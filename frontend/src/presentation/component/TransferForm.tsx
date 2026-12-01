import { Form, Formik, FormikHelpers } from "formik";
import { Button } from "primereact/button";
import { useEffect, useMemo, useRef } from "react";
import * as Yup from "yup";
import { ApiFailure } from "@model/ApiFailure";
import { AccountsOverview, MAX_DESCRIPTION_LENGTH, MIN_AMOUNT, TransferInput } from "@model/transfers";
import { parseAmount } from "@use-case/amount";
import { formatPesos } from "@utils/format";
import { Field } from "./Field";

export interface FormValues {
  account: string;
  amount: string;
  description: string;
}

const INITIAL_VALUES: FormValues = { account: "", amount: "", description: "" };
const NO_CONTROL_CHARS = /^[^\p{Cc}]*$/u;
const SERVER_FIELD_TO_FORM: Readonly<Record<string, keyof FormValues>> = {
  cuentaInscritaId: "account",
  monto: "amount",
  descripcion: "description",
};

// Mismas reglas que el servidor (RN-10): entero >= 1.000, cupo, descripción <= 100 sin caracteres de control.
function buildSchema(availableQuota: number): Yup.ObjectSchema<FormValues> {
  return Yup.object({
    account: Yup.string().required("Selecciona una cuenta destino"),
    amount: Yup.string()
      .required("Ingresa el monto")
      .test("integer", "Ingresa un monto en pesos, sin decimales ni signos", value => parseAmount(value) !== null)
      .test("min", `El monto mínimo es ${formatPesos(MIN_AMOUNT)}`, value => {
        const amount = parseAmount(value);
        return amount === null || amount >= MIN_AMOUNT;
      })
      .test("quota", `El monto supera tu cupo disponible de ${formatPesos(availableQuota)}`, value => {
        const amount = parseAmount(value);
        return amount === null || amount <= availableQuota;
      }),
    description: Yup.string()
      .default("")
      .max(MAX_DESCRIPTION_LENGTH, `La descripción admite máximo ${MAX_DESCRIPTION_LENGTH} caracteres`)
      .matches(NO_CONTROL_CHARS, "La descripción no admite saltos de línea ni caracteres de control"),
  });
}

interface Props {
  overview: AccountsOverview;
  locked: boolean;
  submitting: boolean;
  failure: ApiFailure | null;
  onSubmit: (input: TransferInput) => Promise<void>;
}

export function TransferForm({ overview, locked, submitting, failure, onSubmit }: Readonly<Props>): JSX.Element {
  const schema = useMemo(() => buildSchema(overview.availableQuota), [overview.availableQuota]);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (failure !== null && !locked) {
      summaryRef.current?.focus();
    }
  }, [failure, locked]);

  const handleSubmit = async (values: FormValues, helpers: FormikHelpers<FormValues>): Promise<void> => {
    const amount = parseAmount(values.amount);
    if (amount === null) {
      return;
    }
    await onSubmit({ registeredAccountId: values.account, amount, description: values.description });
    helpers.setSubmitting(false);
  };

  return (
    <Formik initialValues={INITIAL_VALUES} validationSchema={schema} onSubmit={handleSubmit}>
      {({ errors, touched, submitCount, getFieldProps }) => {
        const show = (name: keyof FormValues): string | undefined =>
          touched[name] || submitCount > 0 ? errors[name] : undefined;
        const serverErrors = failure === null || failure.kind !== "http" ? {} : failure.fields;
        const serverError = (name: keyof FormValues): string | undefined =>
          Object.entries(serverErrors).find(([wire]) => SERVER_FIELD_TO_FORM[wire] === name)?.[1];
        const fieldError = (name: keyof FormValues): string | undefined => show(name) ?? serverError(name);
        return (
          <Form noValidate aria-label="Transferir a cuenta inscrita">
            <fieldset disabled={locked || submitting} className="form-fieldset">
              <legend className="sr-only">Datos de la transferencia</legend>
              <Field id="account" label="Cuenta destino" error={fieldError("account")} required>
                {aria => (
                  <select {...getFieldProps("account")} {...aria} className="p-inputtext p-component w-full">
                    <option value="">Selecciona una cuenta</option>
                    {overview.accounts.map(account => (
                      <option key={account.id} value={account.id}>
                        {`${account.alias} - ${account.bank} - ${account.maskedNumber}`}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field
                id="amount"
                label="Monto (COP)"
                hint="Solo números, sin decimales. Ejemplo: 850000"
                error={fieldError("amount")}
                required
              >
                {aria => (
                  <input
                    {...getFieldProps("amount")}
                    {...aria}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className="p-inputtext p-component w-full"
                  />
                )}
              </Field>
              <Field
                id="description"
                label="Descripción (opcional)"
                hint={`Aparece en el extracto del titular. Máximo ${MAX_DESCRIPTION_LENGTH} caracteres.`}
                error={fieldError("description")}
              >
                {aria => (
                  <input
                    {...getFieldProps("description")}
                    {...aria}
                    type="text"
                    autoComplete="off"
                    className="p-inputtext p-component w-full"
                  />
                )}
              </Field>
              <Button
                type="submit"
                label={submitting ? "Enviando..." : "Transferir"}
                loading={submitting}
                disabled={locked || submitting}
                aria-busy={submitting}
              />
            </fieldset>
            <div ref={summaryRef} tabIndex={-1} className="form-error-region">
              {failure !== null && !failure.isAmbiguous && !failure.isSessionExpired && (
                <p role="alert" className="error-text">
                  {failure.message}
                </p>
              )}
            </div>
          </Form>
        );
      }}
    </Formik>
  );
}
