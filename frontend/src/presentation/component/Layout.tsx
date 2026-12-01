import { ReactNode } from "react";

// Estructura común: encabezado de marca, contenido principal y pie. Un solo <main> por página (WCAG 1.3.1).
export function Layout({ children }: Readonly<{ children: ReactNode }>): JSX.Element {
  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">
            <svg className="brand-logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
              <path d="M2 26 L12 10 L17 18 L21 13 L30 26 Z" fill="currentColor" />
              <circle cx="24" cy="7" r="3" fill="currentColor" opacity="0.6" />
            </svg>
            <span className="brand-name">Banco Cordillera</span>
          </span>
          <span className="secure-badge">
            <i className="pi pi-lock" aria-hidden="true" /> Canal seguro
          </span>
        </div>
      </header>
      <main className="page">{children}</main>
      <footer className="footer">Banco Cordillera · Entidad ficticia para fines de prueba</footer>
    </div>
  );
}
