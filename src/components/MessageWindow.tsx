import { useEffect, useState, useRef } from "react";
import { getCurrentWindow, currentMonitor } from "@tauri-apps/api/window";
import { LogicalPosition } from "@tauri-apps/api/window";
import "../styles/message.css"


function MessageWindow() {
    const [message, setMessage] = useState("");

    //reference to websocket, allows to store value that is retained between render passes
    const socketRef = useRef<WebSocket | null>(null);
    const [connectionStatus, setConnectionStatus] = useState("Connecting...");
    const [receivedMessage, setReceivedMessage] = useState("");

    const [serverAddress, setServerAddress] = useState("localhost");
    const [pairingCode, setPairingCode] = useState("");

    //connect to server
    function connectToServer() {
        const address = serverAddress.trim();
        const code = pairingCode.trim();
        if (!address || !code) {
            setConnectionStatus("Enter IP and Code")
            return;
        }

        socketRef.current?.close();
        setConnectionStatus("Connecting...");
        const socket = new WebSocket(`ws://${address}:8080`)
        socketRef.current = socket;

        socket.onopen = () => {
            socket.send(JSON.stringify({
                type: "auth",
                code: code
            }));
        }

        socket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === "auth") {
                    if (data.success) {
                        setConnectionStatus("Connected");
                    } else {
                        setConnectionStatus("Wrong pairing code");
                    }
                }

                if (data.type === "chat") {
                    setReceivedMessage(data.text);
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

    function sendMessage() {
        const socket = socketRef.current;

        if (
            socket &&
            socket.readyState === WebSocket.OPEN &&
            connectionStatus === "Connected" &&
            message.trim()
        ) {
            socket.send(JSON.stringify({
                type: "chat",
                text: message.trim()
            }));

            setMessage("");
        }
    }

    // Close connection when app closes
    useEffect(() => {
        return () => {
            socketRef.current?.close();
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

    function close() {
        window.close();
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
