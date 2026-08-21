import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// Point Excalidraw at the fonts served by the `excalidraw-assets` Vite plugin
// instead of its default esm.sh CDN fallback. Must be set before Excalidraw renders.
window.EXCALIDRAW_ASSET_PATH = "/excalidraw-assets/";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
