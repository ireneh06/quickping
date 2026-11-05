import { useEffect, useState, useRef } from "react";
import { getCurrentWindow, currentMonitor } from "@tauri-apps/api/window";
import { LogicalPosition } from "@tauri-apps/api/window";
import "./App.css";
import MessageWindow from "./components/MessageWindow";

function App() {


  return (
    <MessageWindow></MessageWindow>
  );
}

export default App;
