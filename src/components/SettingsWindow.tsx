import { useCallback, useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import "../styles/settings.css";
import useWebSocket from "../hooks/useWebSocket";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { invoke } from "@tauri-apps/api/core";

function SettingsWindow() {
    const [hostConnection, setHostConnection] = useState(false);
    const [serverAddress, setServerAddress] = useState("localhost");
    const [pairingCode, setPairingCode] = useState("");
    const [chatWindowOpen, setChatWindowOpen] = useState(false);

    const { isAuthenticated, connectToServer } = useWebSocket(serverAddress, pairingCode);

    const ensureMessageWindow = useCallback(async () => {
        setChatWindowOpen(true);

        const existingWindow = await WebviewWindow.getByLabel("message");
        if (existingWindow) {
            await existingWindow.show();
            await existingWindow.setFocus();
            return;
        }

        const messageWindow = new WebviewWindow("message", {
            url: "index.html?window=message",
            title: "QuickPing",
            width: 300,
            height: 200,
            decorations: false,
            alwaysOnTop: true,
            resizable: false,
        });

        messageWindow.once("tauri://created", () => {
            console.log("MessageWindow created");
        });

        messageWindow.once("tauri://error", (error) => {
            console.error("Error creating MessageWindow:", error);
        });
    }, []);

    useEffect(() => {
        let unlisten: (() => void) | undefined;

        async function setupListener() {
            unlisten = await listen("message-window-closed", () => {
                setChatWindowOpen(false);
            });
        }

        void setupListener();

        return () => {
            unlisten?.();
        };
    }, []);

    useEffect(() => {
        if (!isAuthenticated || chatWindowOpen) return;
        void ensureMessageWindow();
    }, [isAuthenticated, chatWindowOpen, ensureMessageWindow]);

    async function startServer() {
        const hostAddress = "127.0.0.1";
        const hostCode = "QP-4829";

        try {
            console.log("starting server");
            const result = await invoke<string>("start_server");
            console.log("server started", result);
        } catch (error) {
            console.warn("Server had already started or could not be launched from the app:", error);
        }

        setServerAddress(hostAddress);
        setPairingCode(hostCode);
        await connectToServer(hostAddress, hostCode);
    }

    return (
        <div className="settings-window">
            <div className="header">
                <span>Server Connection</span>
            </div>

            <div className="input-section">
                {!hostConnection && (
                    <div className="connection-input">
                        <div className="server-address-input">
                            <span>Server Adress:</span>
                            <input
                                id="ip-input"
                                value={serverAddress}
                                onChange={(e) => setServerAddress(e.currentTarget.value)}
                                placeholder="Enter Server IP-Address"
                            />
                        </div>

                        <div className="pairing-code-input">
                            <span>Pairing Code:</span>
                            <input
                                id="connection-settings"
                                value={pairingCode}
                                onChange={(e) => setPairingCode(e.currentTarget.value)}
                                placeholder="Enter pairing code"
                            />
                        </div>

                        <button type="submit" onClick={() => void connectToServer(serverAddress, pairingCode)}>
                            Connect
                        </button>
                    </div>
                )}

                {hostConnection && (
                    <div className="host-connection-input">
                        <div className="server-address-input">
                            <span>Server Adress:</span>
                            <span>127.0.0.1</span>
                        </div>

                        <div className="pairing-code-input">
                            <span>Pairing Code:</span>
                            <span>QP-4829</span>
                        </div>

                        <button type="submit" onClick={() => void startServer()}>
                            Start server
                        </button>
                    </div>
                )}
            </div>

            {isAuthenticated && !chatWindowOpen && (
                <button type="button" onClick={() => void ensureMessageWindow()}>
                    Open chat
                </button>
            )}

            <button type="button" onClick={() => setHostConnection((current) => !current)}>
                {hostConnection ? "Connect to Server" : "Host a server"}
            </button>
        </div>
    );
}

export default SettingsWindow;
