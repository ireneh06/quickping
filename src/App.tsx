import "./App.css";
import MessageWindow from "./components/MessageWindow";
import SettingsWindow from "./components/SettingsWindow";

function App() {
  // Read the window type from URLs such as index.html?window=message.
  const windowType = new URLSearchParams(window.location.search).get("window");

  return windowType === "message" ? <MessageWindow /> : <SettingsWindow />;
}

export default App;
