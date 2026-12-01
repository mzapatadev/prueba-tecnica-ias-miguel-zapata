import { Button } from "primereact/button";
import { FormEvent, useState } from "react";
import { Field } from "./Field";

// Inicio de sesión simulado (enunciado 4.1): el token se digita y vive solo en memoria; nunca se persiste.
interface Props {
  onLogin: (token: string) => void;
  initialError: string | undefined;
}

export function LoginPanel({ onLogin, initialError }: Readonly<Props>): JSX.Element {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | undefined>(initialError);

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
    <section className="card login-card" aria-labelledby="login-title">
      <h1 id="login-title">Hola de nuevo</h1>
      <p className="lead">Ingresa para transferir a tus cuentas inscritas.</p>
      <form noValidate onSubmit={handleSubmit} aria-label="Ingresar al canal web">
        <Field id="token" label="Token de acceso" hint="Usa uno de los tokens de prueba." error={error} required>
          {aria => (
            <input
              {...aria}
              type="password"
              autoComplete="off"
              value={token}
              onChange={event => setToken(event.target.value)}
              className="input"
            />
          )}
        </Field>
        <Button type="submit" label="Ingresar" className="btn-primary w-full" />
      </form>
    </section>
  );
}
