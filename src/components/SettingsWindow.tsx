import { useCallback, useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import "../styles/settings.css";
import useWebSocket from "../hooks/useWebSocket";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { invoke } from "@tauri-apps/api/core";
import ConnectView from "./ConnectView";
import HostView from "./HostView";

function SettingsWindow() {
    const [activeView, setActiveView] = useState<"connect" | "host">("connect");
    const [serverAddress, setServerAddress] = useState("localhost");
    const [pairingCode, setPairingCode] = useState("");
    const [hostPairingCode, setHostPairingCode] = useState("");
    const [hostIpAddress, setHostIpAddress] = useState("");
    const [hostError, setHostError] = useState("");
    const [chatWindowOpen, setChatWindowOpen] = useState(false);
    const [serverStarting, setServerStarting] = useState(false);
    const [serverStopping, setServerStopping] = useState(false);
    const [serverRunning, setServerRunning] = useState(false);
    const [connectedToHostedServer, setConnectedToHostedServer] = useState(false);
    const serverStartingRef = useRef(false);
    const serverStoppingRef = useRef(false);
    const wasAuthenticatedRef = useRef(false);

    const { connectionStatus, isAuthenticated, connectToServer, disconnectFromServer } = useWebSocket(serverAddress, pairingCode);
    const isConnecting = connectionStatus === "Connecting...";
    const isServerBusy = serverStarting || serverStopping;
    const connectionControlsDisabled = isConnecting || chatWindowOpen || isAuthenticated;

    const ensureMessageWindow = useCallback(async () => {
        try {
            const existingWindow = await WebviewWindow.getByLabel("message");
            if (existingWindow) {
                await existingWindow.show();
                await existingWindow.setFocus();
                setChatWindowOpen(true);
                return;
            }

            setChatWindowOpen(true);
            const messageWindow = new WebviewWindow("message", {
                url: "index.html?window=message",
                title: "QuickPing",
                width: 300,
                height: 200,
                decorations: false,
                resizable: false,
            });

            messageWindow.once("tauri://created", () => {
                console.info("Message window created");
            });

            messageWindow.once("tauri://error", (error) => {
                setChatWindowOpen(false);
                console.error("Error creating message window:", error);
            });
        } catch (error) {
            setChatWindowOpen(false);
            console.error("Unable to open message window:", error);
        }
    }, []);

    useEffect(() => {
        let unlisten: (() => void) | undefined;
        let cancelled = false;

        async function setupListener() {
            const stopListening = await listen("message-window-closed", () => {
                setChatWindowOpen(false);
                setConnectedToHostedServer(false);
                disconnectFromServer();
            });
            if (cancelled) stopListening();
            else unlisten = stopListening;
        }

        void setupListener();

        return () => {
            cancelled = true;
            unlisten?.();
        };
    }, [disconnectFromServer]);

    useEffect(() => {
        let cancelled = false;

        async function syncMessageWindowState() {
            try {
                const messageWindow = await WebviewWindow.getByLabel("message");
                if (!cancelled) setChatWindowOpen(messageWindow !== null);
            } catch (error) {
                console.error("Unable to check message window state:", error);
            }
        }

        void syncMessageWindowState();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!isAuthenticated) return;
        void ensureMessageWindow();
    }, [isAuthenticated, ensureMessageWindow]);

    useEffect(() => {
        if (isAuthenticated) {
            wasAuthenticatedRef.current = true;
            return;
        }

        if (!wasAuthenticatedRef.current) return;
        wasAuthenticatedRef.current = false;
        setConnectedToHostedServer(false);

        if (!chatWindowOpen) return;
        setChatWindowOpen(false);
        void WebviewWindow.getByLabel("message")
            .then((messageWindow) => messageWindow?.close())
            .catch((error) => console.error("Unable to close the disconnected message window:", error));
    }, [isAuthenticated, chatWindowOpen]);

    async function startServer() {
        if (serverStartingRef.current || serverStoppingRef.current || serverRunning || isAuthenticated || chatWindowOpen) return;

        const randomBytes = crypto.getRandomValues(new Uint8Array(8));
        const hostCode = `QP-${Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase()}`;

        serverStartingRef.current = true;
        setServerStarting(true);
        setHostError("");
        try {
            console.info("Starting server");
            const ipAddress = await invoke<string>("start_server", { pairingCode: hostCode });
            setHostIpAddress(ipAddress);
            setHostPairingCode(hostCode);
            setServerRunning(true);
            setConnectedToHostedServer(true);
            await connectToServer("127.0.0.1", hostCode);
        } catch (error) {
            console.warn("Server had already started or could not be launched from the app:", error);
            setHostError(String(error));
            serverStartingRef.current = false;
            setServerStarting(false);
            return;
        }

        serverStartingRef.current = false;
        setServerStarting(false);
    }

    async function stopServer() {
        if (serverStoppingRef.current || serverStartingRef.current || !serverRunning) return;

        serverStoppingRef.current = true;
        setServerStopping(true);
        setHostError("");
        try {
            await invoke<string>("stop_server");
            setServerRunning(false);
            setHostIpAddress("");
            setHostPairingCode("");

            if (connectedToHostedServer) {
                disconnectFromServer();
                setConnectedToHostedServer(false);
            }
        } catch (error) {
            setHostError(String(error));
        } finally {
            serverStoppingRef.current = false;
            setServerStopping(false);
        }
    }

    async function disconnectAndCloseChat() {
        disconnectFromServer();
        setConnectedToHostedServer(false);
    }

    function connectToHostedServer() {
        if (!serverRunning || !hostPairingCode || connectionControlsDisabled) return;
        setConnectedToHostedServer(true);
        connectToServer("127.0.0.1", hostPairingCode);
    }

    function connectToRemoteServer() {
        if (serverRunning || connectionControlsDisabled) return;
        setConnectedToHostedServer(false);
        connectToServer(serverAddress, pairingCode);
    }

    return (
        <div className="settings-window">
            <div className="header">
                <span>{activeView === "connect" ? "Connect to another laptop" : "Host your own server"}</span>
            </div>
            {activeView === "connect" ? (
                <ConnectView
                    serverAddress={serverAddress}
                    pairingCode={pairingCode}
                    onServerAddressChange={setServerAddress}
                    onPairingCodeChange={setPairingCode}
                    isConnecting={isConnecting}
                    isAuthenticated={isAuthenticated}
                    isDisabled={connectionControlsDisabled}
                    serverRunning={serverRunning}
                    chatWindowOpen={chatWindowOpen}
                    onConnect={connectToRemoteServer}
                    onDisconnect={() => void disconnectAndCloseChat()}
                    onHost={() => setActiveView("host")}
                />
            ) : (
                <HostView
                    hostIpAddress={hostIpAddress}
                    pairingCode={hostPairingCode}
                    error={hostError}
                    isServerBusy={isServerBusy}
                    isConnecting={isConnecting}
                    isAuthenticated={isAuthenticated}
                    isConnectedToHostedServer={connectedToHostedServer}
                    isConnectionDisabled={connectionControlsDisabled}
                    isChatWindowOpen={chatWindowOpen}
                    serverRunning={serverRunning}
                    serverStarting={serverStarting}
                    serverStopping={serverStopping}
                    onBack={() => setActiveView("connect")}
                    onStartServer={() => void startServer()}
                    onStopServer={() => void stopServer()}
                    onConnectToHostedServer={connectToHostedServer}
                    onDisconnect={() => void disconnectAndCloseChat()}
                />
            )}
        </div>
    );
}

export default SettingsWindow;
