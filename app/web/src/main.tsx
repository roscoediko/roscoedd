import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<App />);

// Keep the app on the device so the rulebook opens offline. Browsers allow this only on https:// or localhost.
if ("serviceWorker" in navigator && window.isSecureContext && import.meta.env.PROD)
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
