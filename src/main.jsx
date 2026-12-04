import React from "react";
import ReactDOM from "react-dom/client";
import Casca from "./Casca.jsx";
import { Porteiro } from "./Entrar.jsx";
import "./estilo.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Porteiro>
      <Casca />
    </Porteiro>
  </React.StrictMode>
);

// Guarda o esqueleto do app (página, código, ícones) para ele abrir sem internet. Nunca guarda dados.
// Só no app publicado.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
