if (typeof window !== "undefined" && (window as any).global === undefined) {
  (window as any).global = window;
}
import { Buffer } from "buffer";
import process from "process";
import "./index.css";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import 'mapbox-gl/dist/mapbox-gl.css';

if (typeof window !== "undefined") {
  (window as any).Buffer = Buffer;
  (window as any).process = process;
}
ReactDOM.createRoot(document.getElementById("root")!).render(<App />);
