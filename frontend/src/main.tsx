import "primeicons/primeicons.css";
import "primeflex/primeflex.css";
import "primereact/resources/themes/lara-light-blue/theme.css";
import "primereact/resources/primereact.min.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createGateway } from "@config/ioc";
import { App } from "@component/App";
import "./styles.css";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Root container not found");
}

createRoot(container).render(
  <StrictMode>
    <App gateway={createGateway()} />
  </StrictMode>,
);
