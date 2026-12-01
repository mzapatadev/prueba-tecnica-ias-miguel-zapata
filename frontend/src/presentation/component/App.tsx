import { useState } from "react";
import { TransferGateway } from "@gateway/TransferGateway";
import { Layout } from "./Layout";
import { LoginPanel } from "./LoginPanel";
import { TransferPage } from "./TransferPage";

const INVALID_TOKEN_MESSAGE = "No pudimos validar tu token. Verifícalo e intenta de nuevo.";

// El token vive únicamente en el estado de React: no se escribe en localStorage, sessionStorage ni IndexedDB.
export function App({ gateway }: Readonly<{ gateway: TransferGateway }>): JSX.Element {
  const [token, setToken] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | undefined>(undefined);

  const handleInvalidToken = (): void => {
    setToken(null);
    setLoginError(INVALID_TOKEN_MESSAGE);
  };
  return (
    <Layout>
      {token === null ? (
        <LoginPanel onLogin={setToken} initialError={loginError} />
      ) : (
        <TransferPage
          gateway={gateway}
          token={token}
          onLogout={() => setToken(null)}
          onInvalidToken={handleInvalidToken}
        />
      )}
    </Layout>
  );
}
