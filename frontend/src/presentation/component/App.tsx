import { useState } from "react";
import { TransferGateway } from "@gateway/TransferGateway";
import { Layout } from "./Layout";
import { LoginPanel } from "./LoginPanel";
import { TransferPage } from "./TransferPage";

// El token vive únicamente en el estado de React: no se escribe en localStorage, sessionStorage ni IndexedDB.
export function App({ gateway }: Readonly<{ gateway: TransferGateway }>): JSX.Element {
  const [token, setToken] = useState<string | null>(null);
  return (
    <Layout>
      {token === null ? (
        <LoginPanel onLogin={setToken} />
      ) : (
        <TransferPage gateway={gateway} token={token} onLogout={() => setToken(null)} />
      )}
    </Layout>
  );
}
