import { Button } from "primereact/button";
import { FormEvent, useState } from "react";
import { Field } from "./Field";

// Inicio de sesión simulado (enunciado 4.1): el token se digita y vive solo en memoria; nunca se persiste.
export function LoginPanel({ onLogin }: Readonly<{ onLogin: (token: string) => void }>): JSX.Element {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);

  const handleSubmit = (event: FormEvent): void => {
    event.preventDefault();
    const trimmed = token.trim();
    if (trimmed === "") {
      setError("Ingresa tu token de acceso");
      return;
    }
    onLogin(trimmed);
  };

  return (
    <main className="page">
      <h1>Banco Cordillera</h1>
      <form noValidate onSubmit={handleSubmit} aria-label="Ingresar al canal web" className="panel">
        <Field id="token" label="Token de acceso" error={error} required>
          {aria => (
            <input
              {...aria}
              type="password"
              autoComplete="off"
              value={token}
              onChange={event => setToken(event.target.value)}
              className="p-inputtext p-component w-full"
            />
          )}
        </Field>
        <Button type="submit" label="Ingresar" />
      </form>
    </main>
  );
}
