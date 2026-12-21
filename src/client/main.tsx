import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/grenze-gotisch";
import "@fontsource/grenze/600.css";
import "@fontsource-variable/literata/wght.css";
import "@fontsource-variable/literata/wght-italic.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "./estilos/luz.css";
import "./estilos/base.css";
import "./estilos/inicio.css";
import "./estilos/juego.css";
import { App } from "./App";

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
