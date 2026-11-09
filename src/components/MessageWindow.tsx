import { useEffect, useState } from "react";
import { getCurrentWindow, currentMonitor } from "@tauri-apps/api/window";
import { LogicalPosition } from "@tauri-apps/api/window";
import { listen, emit } from "@tauri-apps/api/event";
import "../styles/message.css";

type MessageEntry = {
    id: string;
    text: string;
    mine: boolean;
};

function MessageWindow() {
    const [message, setMessage] = useState("");
    const [messages, setMessages] = useState<MessageEntry[]>([]);
    const [connectionStatus, setConnectionStatus] = useState("Disconnected");

    async function sendMessage() {
        const trimmed = message.trim();
        if (!trimmed) return;

        const entry: MessageEntry = {
            id: `${Date.now()}-${Math.random()}`,
            text: trimmed,
            mine: true,
        };

        setMessages((existing) => [...existing, entry]);
        await emit("send-message", trimmed);
        setMessage("");
    }

    useEffect(() => {
        let unlistenMessage: (() => void) | undefined;
        let unlistenStatus: (() => void) | undefined;

        async function setupListeners() {
            unlistenMessage = await listen<string>("new-message", (event) => {
                setMessages((existing) => [
                    ...existing,
                    {
                        id: `${Date.now()}-${Math.random()}`,
                        text: event.payload,
                        mine: false,
                    },
                ]);
            });

            unlistenStatus = await listen<string>("connection-status", (event) => {
                setConnectionStatus(event.payload);
            });
            await emit("message-window-ready");
        }

        void setupListeners();

        return () => {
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
            const appWindow = getCurrentWindow();
            await appWindow.setAlwaysOnTop(true);
            await positionWindow();
        }

        void initializeWindow();
    }, []);

    async function close() {
        const appWindow = getCurrentWindow();
        await emit("message-window-closed");
        await appWindow.close();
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
                <div className="close-button" onClick={() => void close()} aria-label="Close chat window">
                    X
                </div>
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
