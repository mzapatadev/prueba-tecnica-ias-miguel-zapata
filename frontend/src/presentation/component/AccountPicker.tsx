import { FieldInputProps } from "formik";
import { RegisteredAccount } from "@model/transfers";

interface Props {
  accounts: RegisteredAccount[];
  error: string | undefined;
  fieldProps: (value: string) => FieldInputProps<string>;
}

const ERROR_ID = "account-error";

// Grupo de radios nativos con apariencia de tarjeta: accesible por teclado (flechas) y con nombre completo
// (alias, banco, tipo, titular y número enmascarado) para que el lector de pantalla confirme el destino.
export function AccountPicker({ accounts, error, fieldProps }: Readonly<Props>): JSX.Element {
  return (
    <fieldset className="account-picker" aria-describedby={error === undefined ? undefined : ERROR_ID}>
      <legend>
        Cuenta destino<span aria-hidden="true"> *</span>
      </legend>
      <div className="account-grid">
        {accounts.map(account => (
          <label key={account.id} className="account-card">
            <input {...fieldProps(account.id)} type="radio" required />
            <span className="account-avatar" aria-hidden="true">
              {account.alias.charAt(0).toUpperCase()}
            </span>
            <span className="account-text">
              <span className="account-alias">{account.alias}</span>
              <span className="account-meta">
                {account.bank} · {account.type} · {account.maskedNumber}
              </span>
              <span className="account-holder">{account.holder}</span>
            </span>
          </label>
        ))}
      </div>
      {error !== undefined && (
        <small id={ERROR_ID} role="alert" className="error-text">
          {error}
        </small>
      )}
    </fieldset>
  );
}
