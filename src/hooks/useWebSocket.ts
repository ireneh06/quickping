import { useEffect, useState, useRef, useCallback } from "react";
import { listen, emitTo } from "@tauri-apps/api/event";
import type { ChatMessage } from "../types/Message";


function useWebSocket(serverAddress: string, pairingCode: string) {
    const socketRef = useRef<WebSocket | null>(null);
    const connectionAttemptRef = useRef(false);
    const [connectionStatus, setConnectionStatus] = useState("Disconnected");
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    useEffect(() => {
        let unlisten: (() => void) | undefined;
        let cancelled = false;

        async function setupListener() {
            const stopListening = await listen<ChatMessage>("send-message", (event) => {
                const socket = socketRef.current;

                if (
                    socket &&
                    socket.readyState === WebSocket.OPEN &&
                    isAuthenticated &&
                    typeof event.payload?.id === "string" &&
                    typeof event.payload?.text === "string"
                ) {
                    socket.send(JSON.stringify({
                        type: "chat",
                        id: event.payload.id,
                        text: event.payload.text,
                    }));
                }
            });
            if (cancelled) stopListening();
            else unlisten = stopListening;
        }

        void setupListener();

        return () => {
            cancelled = true;
            unlisten?.();
        };
    }, [isAuthenticated]);

    useEffect(() => {
        let unlisten: (() => void) | undefined;
        let cancelled = false;

        async function setupListener() {
            const stopListening = await listen("message-window-ready", async () => {
                await emitTo(
                    "message",
                    "connection-status",
                    connectionStatus
                );
            });
            if (cancelled) stopListening();
            else unlisten = stopListening;
        }

        void setupListener();

        return () => {
            cancelled = true;
            unlisten?.();
        };
    }, [connectionStatus]);

    const connectToServer = useCallback((
        addressInput = serverAddress,
        codeInput = pairingCode
    ) => {
        if (connectionAttemptRef.current || isAuthenticated) return;

        let authRejected = false;
        const address = addressInput.trim();
        const code = codeInput.trim();
        if (!address || !code) {
            setConnectionStatus("Enter IP and code");
            return;
        }
        console.info("Connecting to:", address);

        connectionAttemptRef.current = true;
        socketRef.current?.close();
        setIsAuthenticated(false);
        setConnectionStatus("Connecting...");
        let socket: WebSocket;
        try {
            socket = new WebSocket(`ws://${address}:8080`);
        } catch {
            connectionAttemptRef.current = false;
            setConnectionStatus("Connection error");
            return;
        }
        socketRef.current = socket;

        socket.onopen = () => {
            console.info("WebSocket connected");
            socket.send(JSON.stringify({
                type: "auth",
                code: code
            }));
        }

        socket.onmessage = async (event) => {
            if (socketRef.current !== socket) return;
            try {
                const data = JSON.parse(event.data);
                if (data.type === "auth") {
                    if (data.success) {
                        setConnectionStatus("Connected");
                        setIsAuthenticated(true);
                        connectionAttemptRef.current = false;
                    } else {
                        authRejected = true;
                        connectionAttemptRef.current = false;
                        setConnectionStatus("Wrong pairing code");
                        setIsAuthenticated(false);
                    }
                }

                if (
                    data.type === "chat" &&
                    typeof data.id === "string" &&
                    typeof data.text === "string"
                ) {
                    const chatMessage: ChatMessage = { id: data.id, text: data.text };
                    await emitTo("message", "new-message", chatMessage);
                }
            } catch {
                console.error("Received an invalid server message");
            }
        }

        socket.onclose = () => {
            if (socketRef.current !== socket) return;
            connectionAttemptRef.current = false;
            setIsAuthenticated(false);
            if (!authRejected) setConnectionStatus("Disconnected");
        };

        socket.onerror = () => {
            if (socketRef.current === socket) {
                connectionAttemptRef.current = false;
                setConnectionStatus("Connection error");
            }
        };

    }, [serverAddress, pairingCode, isAuthenticated]);

    const disconnectFromServer = useCallback(() => {
        const socket = socketRef.current;
        socketRef.current = null;
        connectionAttemptRef.current = false;
        setIsAuthenticated(false);
        setConnectionStatus("Disconnected");
        socket?.close();
    }, []);

    useEffect(() => {
        return () => {
            socketRef.current?.close();
        };
    }, []);

    useEffect(() => {
        emitTo("message", "connection-status", connectionStatus);
    }, [connectionStatus]);

    return {
        connectionStatus,
        isAuthenticated,
        connectToServer,
        disconnectFromServer,
    };
}

export default useWebSocket;
