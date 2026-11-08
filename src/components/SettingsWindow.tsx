import { useEffect, useState, useRef } from "react";
import "../styles/settings.css"
import useWebSocket from "../hooks/useWebSocket";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";



function SettingsWindow() {

    const [serverAddress, setServerAddress] = useState("localhost");
    const [pairingCode, setPairingCode] = useState("");

    const { connectionStatus, isAuthenticated, connectToServer } =
        useWebSocket(serverAddress, pairingCode);


    useEffect(() => {

        if (!isAuthenticated) return;

        const existingWindow = WebviewWindow.getByLabel("message");

        existingWindow.then((window) => {
            if (window) return;


            const messageWindow = new WebviewWindow("message", {
                url: "index.html?window=message",
                title: "QuickPing",
                width: 300,
                height: 150,
                decorations: false,
                alwaysOnTop: true,
                resizable: false
            });

            messageWindow.once("tauri://created", () => {
                console.log("MessageWindow created");
            });

            messageWindow.once("tauri://error", (error) => {
                console.error("Error creating MessageWindow:", error);
            });
        });
    }, [isAuthenticated]);

    return (
        <div className="settings-window">
            <div className="header">
                <span>Server Connection</span>
            </div>

            <div className="input-section">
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

                <button
                    type="submit"
                    onClick={connectToServer}
                    disabled={connectionStatus === "Connecting..."} //disabled if empty or consists of space
                >Connect</button>

            </div>

        </div>
    );
}
export default SettingsWindow;
