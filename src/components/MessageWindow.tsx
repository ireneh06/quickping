import { useEffect, useState } from "react";
import { getCurrentWindow, currentMonitor } from "@tauri-apps/api/window";
import { LogicalPosition } from "@tauri-apps/api/window";
import { listen, emit } from "@tauri-apps/api/event";
import "../styles/message.css"



function MessageWindow() {
    const [message, setMessage] = useState("");
    const [receivedMessage, setReceivedMessage] = useState("");
    const [connectionStatus, setConnectionStatus] = useState("Disconnected");


    async function sendMessage() {
        if (!message.trim()) return;

        await emit("send-message", message.trim());
        setMessage("");
    }

    useEffect(() => {
        let unlistenMessage: (() => void) | undefined;
        let unlistenStatus: (() => void) | undefined;

        async function setupListeners() {
            unlistenMessage = await listen<string>("new-message", (event) => {
                setReceivedMessage(event.payload);
            });

            unlistenStatus = await listen<string>("connection-status", (event) => {
                setConnectionStatus(event.payload);
            });
            await emit("message-window-ready");
        }

        setupListeners();

        return () => {
            unlistenMessage?.();
            unlistenStatus?.();
        };
    }, []);



    //window position
    useEffect(() => {
        async function positionWindow() {
            const monitor = await currentMonitor(); //infos from screen our window is at 
            if (!monitor) return;

            const workArea = monitor.workArea; //useable screenarea (without taskbar)
            const scale = monitor.scaleFactor;

            const position = workArea.position.toLogical(scale);
            const size = workArea.size.toLogical(scale);

            const windowWidth = 300;
            const windowHeight = 150;
            const margin = 16;

            const x = position.x + size.width - windowWidth - margin;
            const y = position.y + size.height - windowHeight - margin;

            await getCurrentWindow().setPosition( //tauri sets window at calc position
                new LogicalPosition(x, y)
            );
        }
        async function initializeWindow() {
            const appWindow = getCurrentWindow();
            await appWindow.setAlwaysOnTop(true);
            await positionWindow();
        }

        initializeWindow();
    }, []);
    //tauri needs permission to set window position/ always on top
    //src-tauri/capabilities/default.json

    async function close() {
        await getCurrentWindow().close();
    }


    return (
        <div className="message-window">
            <div className="header">
                <div className="status-bar"
                    onMouseDown={(event) => {
                        if (event.button === 0) { //0 = left mouse button
                            getCurrentWindow().startDragging();
                        }
                    }}>
                    <span>Status: {connectionStatus}</span>

                </div>
                <div className="close-button" onClick={close}>
                    {/* <button onClick={close}>X</button> */}
                    X
                </div>

            </div>

            <div className="input-section">

                <input
                    id="message-input"
                    value={message}
                    onChange={(e) => setMessage(e.currentTarget.value)}
                    placeholder="Enter a message..."

                />

                <button
                    type="submit"
                    onClick={sendMessage}
                    disabled={!message.trim() || connectionStatus !== "Connected"} //disabled if empty or consists of space
                >Send</button>

            </div>
            <span>{receivedMessage}</span>
        </div>
    );
}
export default MessageWindow;
