import { useEffect, useState, useRef } from "react";
import { getCurrentWindow, currentMonitor } from "@tauri-apps/api/window";
import { LogicalPosition } from "@tauri-apps/api/window";
import "./App.css";

function App() {
  const [message, setMessage] = useState("");

  //reference to websocket, allows to store value that is retained between render passes
  const socketRef = useRef<WebSocket | null>(null);
  const [connectionStatus, setConnectionStatus] = useState("Connecting...");
  const [receivedMessage, setReceivedMessage] = useState("");

  useEffect(() => {

    //172.20.10.4 //host ip
    const socket = new WebSocket("ws://172.20.10.4:8080");
    //const socket = new WebSocket("ws:localhost:8080");

    socketRef.current = socket;

    socket.onopen = () => {
      setConnectionStatus("Connected");
    };

    socket.onmessage = (event) => {
      setReceivedMessage(event.data);
    };

    socket.onclose = () => {
      setConnectionStatus("Disconnected");
    };

    socket.onerror = () => {
      setConnectionStatus("Connection error");
    };

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, []);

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

  function sendMessage() {
    const socket = socketRef.current;

    if (
      socket &&
      socket.readyState === WebSocket.OPEN &&
      message.trim() //null or !null
    ) {
      socket.send(message);
      setMessage("");
    }
  }


  return (
    <div className="app">
      <div className="header"
        onMouseDown={(event) => {
          if (event.button === 0) { //0 = left mouse button
            getCurrentWindow().startDragging();
          }
        }}>
        <span>Status: {connectionStatus}</span>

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

export default App;
