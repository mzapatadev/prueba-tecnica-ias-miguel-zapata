import { Form, Formik, FormikHelpers } from "formik";
import { Button } from "primereact/button";
import { useEffect, useMemo, useRef } from "react";
import * as Yup from "yup";
import { ApiFailure } from "@model/ApiFailure";
import { AccountsOverview, MAX_DESCRIPTION_LENGTH, MIN_AMOUNT, TransferInput } from "@model/transfers";
import { buildTransferInput, parseAmount } from "@use-case/amount";
import { formatPesos } from "@utils/format";
import { AccountPicker } from "./AccountPicker";
import { Field } from "./Field";

export interface FormValues {
  account: string;
  amount: string;
  description: string;
}

const INITIAL_VALUES: FormValues = { account: "", amount: "", description: "" };
const NO_CONTROL_CHARS = /^[^\p{Cc}]*$/u;
const SERVER_FIELD_TO_FORM: ReadonlyMap<string, keyof FormValues> = new Map([
  ["cuentaInscritaId", "account"],
  ["monto", "amount"],
  ["descripcion", "description"],
]);

// Mismas reglas que el servidor (RN-10): entero >= 1.000, cupo, descripción <= 100 sin caracteres de control.
// Un monto no entero solo lo reporta la primera prueba; las demás lo dejan pasar para no duplicar mensajes.
function buildSchema(availableQuota: number): Yup.ObjectSchema<FormValues> {
  return Yup.object({
    account: Yup.string().required("Selecciona una cuenta destino"),
    amount: Yup.string()
      .required("Ingresa el monto")
      .test("integer", "Ingresa un monto en pesos, sin decimales ni signos", value => parseAmount(value) !== null)
      .test(
        "min",
        `El monto mínimo es ${formatPesos(MIN_AMOUNT)}`,
        value => (parseAmount(value) ?? MIN_AMOUNT) >= MIN_AMOUNT,
      )
      .test(
        "quota",
        `El monto supera tu cupo disponible de ${formatPesos(availableQuota)}`,
        value => (parseAmount(value) ?? 0) <= availableQuota,
      ),
    description: Yup.string()
      .default("")
      .max(MAX_DESCRIPTION_LENGTH, `La descripción admite máximo ${MAX_DESCRIPTION_LENGTH} caracteres`)
      .matches(NO_CONTROL_CHARS, "La descripción no admite saltos de línea ni caracteres de control"),
  });
}

// Errores por campo que devolvió el servidor (400 con "campos"), traducidos a los campos del formulario.
function serverFieldErrors(failure: ApiFailure | null): Partial<Record<keyof FormValues, string>> {
  const errors: Partial<Record<keyof FormValues, string>> = {};
  for (const [wire, message] of Object.entries(failure?.fields ?? {})) {
    const field = SERVER_FIELD_TO_FORM.get(wire);
    if (field !== undefined) {
      errors[field] = message;
    }
  }
  return errors;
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
  const serverErrors = useMemo(() => serverFieldErrors(failure), [failure]);
  const summaryRef = useRef<HTMLDivElement>(null);
  const showSummary = failure !== null && !failure.isAmbiguous && !failure.isSessionExpired;

  useEffect(() => {
    if (showSummary) {
      summaryRef.current?.focus();
    }
  }, [showSummary, failure]);

  const handleSubmit = async (values: FormValues, helpers: FormikHelpers<FormValues>): Promise<void> => {
    await onSubmit(buildTransferInput(values.account, values.amount, values.description));
    helpers.setSubmitting(false);
  };

  return (
    <section className="card" aria-labelledby="form-title">
      <h2 id="form-title">Nueva transferencia</h2>
      <Formik initialValues={INITIAL_VALUES} validationSchema={schema} onSubmit={handleSubmit}>
        {({ errors, touched, submitCount, getFieldProps }) => {
          const fieldError = (name: keyof FormValues): string | undefined =>
            (touched[name] || submitCount > 0 ? errors[name] : undefined) ?? serverErrors[name];
          return (
            <Form noValidate aria-label="Transferir a cuenta inscrita">
              <div ref={summaryRef} tabIndex={-1} className="form-error-region">
                {showSummary && (
                  <p role="alert" className="banner banner-error">
                    <i className="pi pi-times-circle" aria-hidden="true" /> {failure.message}
                  </p>
                )}
              </div>
              <fieldset disabled={locked || submitting} className="form-fieldset">
                <legend className="sr-only">Datos de la transferencia</legend>
                <AccountPicker
                  accounts={overview.accounts}
                  error={fieldError("account")}
                  fieldProps={value => getFieldProps({ name: "account", type: "radio", value })}
                />
                <Field
                  id="amount"
                  label="Monto (COP)"
                  hint="Solo números, sin decimales. Ejemplo: 850.000"
                  error={fieldError("amount")}
                  required
                >
                  {aria => (
                    <div className="amount-input">
                      <span className="amount-prefix" aria-hidden="true">
                        $
                      </span>
                      <input
                        {...getFieldProps("amount")}
                        {...aria}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        className="input input-amount"
                      />
                    </div>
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
                      className="input"
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  label={submitting ? "Enviando..." : "Transferir"}
                  icon="pi pi-send"
                  iconPos="right"
                  loading={submitting}
                  disabled={locked || submitting}
                  aria-busy={submitting}
                  className="btn-primary w-full"
                />
              </fieldset>
            </Form>
          );
        }}
      </Formik>
    </section>
  );
}
