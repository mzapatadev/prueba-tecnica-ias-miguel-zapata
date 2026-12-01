import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom no implementa <dialog>.showModal(); en los navegadores reales sí existe. Este reemplazo imita lo que
// hace el navegador y nos importa probar: marcar el diálogo como abierto y enfocar su primer control.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement): void {
  this.setAttribute("open", "");
  this.querySelector<HTMLElement>("button")?.focus();
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});
