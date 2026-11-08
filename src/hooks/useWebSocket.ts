import { useEffect, useState, useRef } from "react";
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

    function connectToServer() {
        const address = serverAddress.trim();
        const code = pairingCode.trim();
        if (!address || !code) {
            setConnectionStatus("Enter IP and Code")
            return;
        }

        socketRef.current?.close();
        setIsAuthenticated(false);
        setConnectionStatus("Connecting...");
        const socket = new WebSocket(`ws://${address}:8080`)
        socketRef.current = socket;

        socket.onopen = () => {
            socket.send(JSON.stringify({
                type: "auth",
                code: code
            }));
        }

        socket.onmessage = async (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === "auth") {
                    if (data.success) {
                        setConnectionStatus("Connected");
                        setIsAuthenticated(true);
                    } else {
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
            setConnectionStatus("Disconnected");
        };

        socket.onerror = () => {
            setConnectionStatus("Connection error");
        };

    }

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