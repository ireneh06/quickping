import "./App.css";
import MessageWindow from "./components/MessageWindow";
import SettingsWindow from "./components/SettingsWindow";

function App() {
  //reads params of url: index.html?window=message
  const params = new URLSearchParams(window.location.search);
  const windowType = params.get("window");


  if (windowType === "message") {
    return <MessageWindow></MessageWindow>
  }
  return <SettingsWindow></SettingsWindow>;
}

export default App;
