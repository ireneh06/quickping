import { useEffect, useState, useRef, useCallback } from "react";
import { listen, emitTo } from "@tauri-apps/api/event";


function useWebSocket(serverAddress: string, pairingCode: string) {
    const socketRef = useRef<WebSocket | null>(null);
    const [connectionStatus, setConnectionStatus] = useState("Disconnected");
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    useEffect(() => {
        let unlisten: (() => void) | undefined;

        async function setupListener() {
            unlisten = await listen<string>("send-message", (event) => {
                const socket = socketRef.current;

                if (
                    socket &&
                    socket.readyState === WebSocket.OPEN &&
                    isAuthenticated
                ) {
                    socket.send(JSON.stringify({
                        type: "chat",
                        text: event.payload
                    }));
                }
            });
        }

        setupListener();

        return () => {
            unlisten?.();
        };
    }, [isAuthenticated]);

    useEffect(() => {
        let unlisten: (() => void) | undefined;

        async function setupListener() {
            unlisten = await listen("message-window-ready", async () => {
                await emitTo(
                    "message",
                    "connection-status",
                    connectionStatus
                );
            });
        }

        setupListener();

        return () => {
            unlisten?.();
        };
    }, [connectionStatus]);

    const connectToServer = useCallback((
        addressInput = serverAddress,
        codeInput = pairingCode
    ) => {
        let authRejected = false;
        const address = addressInput.trim();
        const code = codeInput.trim();
        if (!address || !code) {
            setConnectionStatus("Enter IP and Code")
            return;
        }
        console.log("3. Connecting to:", address, code);

        socketRef.current?.close();
        setIsAuthenticated(false);
        setConnectionStatus("Connecting...");
        const socket = new WebSocket(`ws://${address}:8080`)
        socketRef.current = socket;

        socket.onopen = () => {
            console.log("4. WebSocket connected");
            socket.send(JSON.stringify({
                type: "auth",
                code: code
            }));
        }

        socket.onmessage = async (event) => {
            if (socketRef.current !== socket) return;
            console.log("5. Server response:", event.data);
            try {
                const data = JSON.parse(event.data);
                if (data.type === "auth") {
                    if (data.success) {
                        setConnectionStatus("Connected");
                        setIsAuthenticated(true);
                    } else {
                        authRejected = true;
                        setConnectionStatus("Wrong pairing code");
                        setIsAuthenticated(false);
                    }
                }

                if (data.type === "chat") {
                    await emitTo("message", "new-message", data.text);
                }
            } catch {
                console.error("Invalid server message");
            }
        }

        socket.onclose = () => {
            if (socketRef.current !== socket) return;
            setIsAuthenticated(false);
            if (!authRejected) setConnectionStatus("Disconnected");
        };

        socket.onerror = () => {
            if (socketRef.current === socket) {
                setConnectionStatus("Connection error");
            }
        };

    }, [serverAddress, pairingCode]); //function stable aslong as serverAddress and pairingCode are stable, otherwise it will be recreated on every render

    useEffect(() => {
        return () => {
            socketRef.current?.close();
        };
    }, []);

    useEffect(() => {
        emitTo("message", "connection-status", connectionStatus);
    }, [connectionStatus]);

    return {
        connectionStatus, isAuthenticated, connectToServer
    };
}

export default useWebSocket;