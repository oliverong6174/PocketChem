import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./index.css";
import App from "./App.tsx";
import { errorLog } from "./utils/bugReport/diagnostics";

errorLog.install(window);

createRoot(document.getElementById("root")!).render(<App />);
