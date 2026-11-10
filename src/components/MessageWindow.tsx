import { useEffect, useRef, useState } from "react";
import { getCurrentWindow, currentMonitor } from "@tauri-apps/api/window";
import { LogicalPosition } from "@tauri-apps/api/window";
import { listen, emit } from "@tauri-apps/api/event";
import "../styles/message.css";
import type { ChatMessage, MessageEntry } from "../types/Message";

function MessageWindow() {
    const [message, setMessage] = useState("");
    const [messages, setMessages] = useState<MessageEntry[]>([]);
    const [connectionStatus, setConnectionStatus] = useState("Disconnected");
    const seenMessageIds = useRef(new Set<string>());

    async function sendMessage() {
        const trimmed = message.trim();
        if (!trimmed) return;

        const chatMessage: ChatMessage = {
            id: crypto.randomUUID(),
            text: trimmed,
        };

        seenMessageIds.current.add(chatMessage.id);
        setMessages((existing) => [...existing, { ...chatMessage, mine: true }]);
        await emit("send-message", chatMessage);
        setMessage("");
    }

    useEffect(() => {
        let unlistenMessage: (() => void) | undefined;
        let unlistenStatus: (() => void) | undefined;
        let cancelled = false;

        async function setupListeners() {
            const stopListeningForMessages = await listen<ChatMessage>("new-message", (event) => {
                const incomingMessage = event.payload;
                if (
                    !incomingMessage ||
                    typeof incomingMessage.id !== "string" ||
                    typeof incomingMessage.text !== "string" ||
                    seenMessageIds.current.has(incomingMessage.id)
                ) {
                    return;
                }

                seenMessageIds.current.add(incomingMessage.id);
                setMessages((existing) => [
                    ...existing,
                    {
                        id: incomingMessage.id,
                        text: incomingMessage.text,
                        mine: false,
                    },
                ]);
            });
            if (cancelled) {
                stopListeningForMessages();
                return;
            }
            unlistenMessage = stopListeningForMessages;

            const stopListeningForStatus = await listen<string>("connection-status", (event) => {
                setConnectionStatus(event.payload);
            });
            if (cancelled) {
                stopListeningForStatus();
                unlistenMessage();
                return;
            }
            unlistenStatus = stopListeningForStatus;
            await emit("message-window-ready");
        }

        void setupListeners();

        return () => {
            cancelled = true;
            unlistenMessage?.();
            unlistenStatus?.();
        };
    }, []);

    useEffect(() => {
        async function positionWindow() {
            const monitor = await currentMonitor();
            if (!monitor) return;

            const workArea = monitor.workArea;
            const scale = monitor.scaleFactor;

            const position = workArea.position.toLogical(scale);
            const size = workArea.size.toLogical(scale);

            const windowWidth = 300;
            const windowHeight = 200;
            const margin = 16;

            const x = position.x + size.width - windowWidth - margin;
            const y = position.y + size.height - windowHeight - margin;

            await getCurrentWindow().setPosition(new LogicalPosition(x, y));
        }

        async function initializeWindow() {
            await positionWindow();
        }

        void initializeWindow();
    }, []);

    async function close() {
        const appWindow = getCurrentWindow();
        try {
            await emit("message-window-closed");
        } finally {
            await appWindow.close();
        }
    }

    return (
        <div className="message-window">
            <div className="header">
                <div
                    className="status-bar"
                    onMouseDown={(event) => {
                        if (event.button === 0) {
                            getCurrentWindow().startDragging();
                        }
                    }}
                >
                    <span>Status: {connectionStatus}</span>
                </div>
                <button className="close-button" type="button" onClick={() => void close()} aria-label="Close chat window">
                    ×
                </button>
            </div>

            <div className="message-list" aria-live="polite">
                {messages.length === 0 ? (
                    <span className="empty-state">Waiting for messages...</span>
                ) : (
                    messages.map((entry) => (
                        <div
                            key={entry.id}
                            className={`message-bubble ${entry.mine ? "mine" : "peer"}`}
                        >
                            <strong>{entry.mine ? "You" : "Peer"}</strong>
                            <span>{entry.text}</span>
                        </div>
                    ))
                )}
            </div>

            <div className="input-section">
                <input
                    id="message-input"
                    value={message}
                    onChange={(e) => setMessage(e.currentTarget.value)}
                    placeholder="Enter a message..."
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            void sendMessage();
                        }
                    }}
                />

                <button
                    type="submit"
                    onClick={() => void sendMessage()}
                    disabled={!message.trim() || connectionStatus !== "Connected"}
                >
                    Send
                </button>
            </div>
        </div>
    );
}

export default MessageWindow;
