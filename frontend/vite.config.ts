/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, Plugin } from "vite";

const src = (path: string): string => fileURLToPath(new URL(`./src/${path}`, import.meta.url));
const DEFAULT_API_URL = "http://localhost:3000";

// Política de seguridad de contenido para el build de producción: solo scripts propios, sin objetos
// embebidos y conexiones únicamente a la API configurada (mitiga XSS y exfiltración de datos).
// No se aplica en desarrollo porque el refresco en caliente de Vite inyecta un script en línea.
function contentSecurityPolicy(apiUrl: string): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    `connect-src 'self' ${apiUrl}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: html =>
      html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    plugins: [react(), contentSecurityPolicy(env["VITE_API_BASE_URL"] ?? DEFAULT_API_URL)],
    resolve: {
      alias: {
        "@config": src("config"),
        "@model": src("domain/model"),
        "@gateway": src("domain/gateway"),
        "@use-case": src("domain/use-case"),
        "@adapter": src("infrastructure/adapter"),
        "@component": src("presentation/component"),
        "@hooks": src("presentation/hooks"),
        "@utils": src("utils"),
      },
    },
    server: { port: 5173 },
    test: {
      globals: true,
      environment: "jsdom",
      setupFiles: ["./tests/setup.ts"],
      css: false,
      include: ["tests/**/*.test.{ts,tsx}"],
      coverage: {
        provider: "v8",
        reporter: ["text-summary", "lcov"],
        include: ["src/**/*.{ts,tsx}"],
        exclude: ["src/main.tsx", "src/vite-env.d.ts", "src/domain/gateway/**"],
        thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
      },
    },
  };
});
