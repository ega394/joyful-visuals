import "./native-feel.css";
import "./joyful-ui.css";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import PenjagaGalat from "./PenjagaGalat.jsx";
import "./index.css";
import { tangkapAjakanPasang } from "./lib/pasangAplikasi.js";
import { pasangServiceWorker, catatKetikan } from "./lib/versiAplikasi.js";

tangkapAjakanPasang();
catatKetikan();
if (import.meta.env.PROD) pasangServiceWorker();

createRoot(document.getElementById("root")!).render(<PenjagaGalat><App /></PenjagaGalat>);
