import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, vi } from "vitest";
import { ApiFailure } from "@model/ApiFailure";
import { App } from "@component/App";
import { SESSION_WARNING_AFTER_MS } from "@hooks/useSessionWarning";
import { fakeGateway, FakeGateway, OVERVIEW, RECEIPT } from "./helpers";

afterEach(() => {
  vi.useRealTimers();
});

async function login(gateway: FakeGateway): Promise<ReturnType<typeof userEvent.setup>> {
  const user = userEvent.setup();
  render(<App gateway={gateway} />);
  await user.type(screen.getByLabelText(/token de acceso/i), "tok-pruebas-10442");
  await user.click(screen.getByRole("button", { name: "Ingresar" }));
  await screen.findByRole("heading", { name: "Tu cupo de hoy" });
  return user;
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, amount: string, description = ""): Promise<void> {
  await user.click(screen.getByRole("radio", { name: /Arriendo/ }));
  await user.clear(screen.getByLabelText(/monto/i));
  await user.type(screen.getByLabelText(/monto/i), amount);
  if (description !== "") {
    await user.type(screen.getByLabelText(/descripción/i), description);
  }
}

const submit = (user: ReturnType<typeof userEvent.setup>): Promise<void> =>
  user.click(screen.getByRole("button", { name: /transferir/i }));

async function expectNoViolations(container: HTMLElement): Promise<void> {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(results.violations.map(v => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("Transfer screen - load states", () => {
  it("should show the loading state, then quota, accounting day and masked accounts", async () => {
    const gateway = fakeGateway();
    let release: ((value: typeof OVERVIEW) => void) | undefined;
    gateway.getAccounts.mockReturnValue(
      new Promise<typeof OVERVIEW>(resolve => {
        release = resolve;
      }),
    );
    const user = userEvent.setup();
    render(<App gateway={gateway} />);
    await user.type(screen.getByLabelText(/token de acceso/i), "tok");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(screen.getByRole("status")).toHaveTextContent(/cargando/i);
    await act(async () => {
      release?.(OVERVIEW);
      await Promise.resolve();
    });
    expect(await screen.findByText(/3\.500\.000/)).toBeInTheDocument();
    expect(screen.getByText(/miércoles, 9 de diciembre de 2026/i)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Arriendo.*Banco Andino.*XXXXXX4821/ })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Cupo diario usado" })).toHaveAttribute("aria-valuenow", "65");
    expect(gateway.getAccounts).toHaveBeenCalledWith("tok");
  });

  it("should show an empty state when the customer has no active accounts", async () => {
    const gateway = fakeGateway();
    gateway.getAccounts.mockResolvedValue({ ...OVERVIEW, accounts: [] });
    await login(gateway);

    expect(screen.getByText(/no tienes cuentas inscritas activas/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /transferir/i })).not.toBeInTheDocument();
  });

  it("should show an error with a retry button when loading fails, and recover on retry", async () => {
    const gateway = fakeGateway();
    gateway.getAccounts.mockRejectedValueOnce(new ApiFailure("Servicio no disponible", { kind: "http", status: 503 }));
    const user = userEvent.setup();
    render(<App gateway={gateway} />);
    await user.type(screen.getByLabelText(/token de acceso/i), "tok");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Servicio no disponible");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByRole("heading", { name: "Tu cupo de hoy" })).toBeInTheDocument();
  });

  it("should ask for the token before calling the API and reject an empty token", async () => {
    const gateway = fakeGateway();
    const user = userEvent.setup();
    render(<App gateway={gateway} />);

    await user.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Ingresa tu token de acceso");
    expect(gateway.getAccounts).not.toHaveBeenCalled();
  });
});

describe("Transfer screen - validation (same rules as the server)", () => {
  it.each([
    ["999", /monto mínimo es \$\s?1\.000/i],
    ["1500,50", /sin decimales ni signos/i],
    ["abc", /sin decimales ni signos/i],
    ["3500001", /supera tu cupo disponible/i],
  ])("should block the amount %s with a clear message and not call the API", async (amount, message) => {
    const gateway = fakeGateway();
    const user = await login(gateway);

    await fillForm(user, amount);
    await submit(user);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(/monto/i)).toHaveAttribute("aria-invalid", "true");
    expect(gateway.createTransfer).not.toHaveBeenCalled();
  });

  it("should require an account and an amount", async () => {
    const user = await login(fakeGateway());

    await submit(user);

    expect(await screen.findByText("Selecciona una cuenta destino")).toBeInTheDocument();
    expect(screen.getByText("Ingresa el monto")).toBeInTheDocument();
  });

  it("should reject a description over 100 characters", async () => {
    const user = await login(fakeGateway());
    await fillForm(user, "5000");
    await user.click(screen.getByLabelText(/descripción/i));
    await user.paste("x".repeat(101));

    await submit(user);

    expect(await screen.findByText(/admite máximo 100/i)).toBeInTheDocument();
  });
});

describe("Transfer screen - submit", () => {
  it("should show number, status and accounting day of the created transfer", async () => {
    const gateway = fakeGateway();
    const user = await login(gateway);

    await fillForm(user, "850.000", "Arriendo diciembre");
    await submit(user);

    const receipt = await screen.findByRole("region", { name: "Transferencia registrada" });
    expect(within(receipt).getByText("tr_9005")).toBeInTheDocument();
    expect(within(receipt).getByText("PENDIENTE")).toBeInTheDocument();
    expect(within(receipt).getByText(/9 de diciembre de 2026/)).toBeInTheDocument();
    expect(gateway.createTransfer).toHaveBeenCalledWith("tok-pruebas-10442", expect.stringMatching(/^[0-9a-f-]{36}$/), {
      registeredAccountId: "ci_01",
      amount: 850_000,
      description: "Arriendo diciembre",
    });
    // El cupo actualizado se ve en la tarjeta de cupo y en el recibo.
    expect(screen.getAllByText(/2\.650\.000/)).toHaveLength(2);
  });

  it("should move the focus to the receipt heading so screen readers announce it", async () => {
    const user = await login(fakeGateway());
    await fillForm(user, "5000");
    await submit(user);

    await waitFor(() => expect(screen.getByRole("heading", { name: "Transferencia registrada" })).toHaveFocus());
  });

  it("should show the server quota error and update the displayed quota", async () => {
    const gateway = fakeGateway();
    gateway.createTransfer.mockRejectedValue(
      new ApiFailure("El monto supera el cupo disponible", {
        kind: "http",
        status: 422,
        code: "CUPO_EXCEDIDO",
        availableQuota: 1_000_000,
      }),
    );
    const user = await login(gateway);

    await fillForm(user, "3000000");
    await submit(user);

    expect(await screen.findByText("El monto supera el cupo disponible")).toBeInTheDocument();
    expect(screen.getByText(/1\.000\.000/)).toBeInTheDocument();
    expect(screen.queryByText(/no pudimos confirmar/i)).not.toBeInTheDocument();
  });

  it("should map server field errors (400) next to the field", async () => {
    const gateway = fakeGateway();
    gateway.createTransfer.mockRejectedValue(
      new ApiFailure("Cuerpo o encabezados inválidos", {
        kind: "http",
        status: 400,
        code: "DATOS_INVALIDOS",
        fields: { monto: "monto mínimo 1000" },
      }),
    );
    const user = await login(gateway);

    await fillForm(user, "5000");
    await submit(user);

    expect(await screen.findByText("monto mínimo 1000")).toBeInTheDocument();
    expect(screen.getByLabelText(/monto/i)).toHaveAttribute("aria-invalid", "true");
  });

  it("should disable the submit button while sending to avoid double submissions", async () => {
    const gateway = fakeGateway();
    let release: ((value: typeof RECEIPT) => void) | undefined;
    gateway.createTransfer.mockReturnValue(
      new Promise<typeof RECEIPT>(resolve => {
        release = resolve;
      }),
    );
    const user = await login(gateway);
    await fillForm(user, "5000");

    await submit(user);

    expect(await screen.findByRole("button", { name: /enviando/i })).toBeDisabled();
    await act(async () => {
      release?.(RECEIPT);
      await Promise.resolve();
    });
    expect(gateway.createTransfer).toHaveBeenCalledTimes(1);
  });
});

describe("Transfer screen - retries without duplicating (Idempotency-Key per intent)", () => {
  it.each([
    ["a network failure", new ApiFailure("Sin conexión", { kind: "network" })],
    ["a gateway 504 without body", new ApiFailure("No pudimos completar la operación.", { kind: "http", status: 504 })],
  ])("should keep the SAME key on retry after %s and show the receipt once", async (_name, failure) => {
    const gateway = fakeGateway();
    gateway.createTransfer.mockRejectedValueOnce(failure);
    const user = await login(gateway);

    await fillForm(user, "850000");
    await submit(user);
    expect(await screen.findByRole("heading", { name: /no pudimos confirmar/i })).toBeInTheDocument();
    expect(screen.getByText(/no se creará una transferencia duplicada/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByRole("heading", { name: "Transferencia registrada" })).toBeInTheDocument();
    const keys = gateway.createTransfer.mock.calls.map(call => call[1] as string);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it("should lock the form while the outcome is uncertain so the data cannot change under the same key", async () => {
    const gateway = fakeGateway();
    gateway.createTransfer.mockRejectedValueOnce(new ApiFailure("Sin conexión", { kind: "network" }));
    const user = await login(gateway);
    await fillForm(user, "850000");
    await submit(user);

    await screen.findByRole("heading", { name: /no pudimos confirmar/i });

    expect(screen.getByLabelText(/monto/i)).toBeDisabled();
  });

  it("should renew the key when the user discards the failure and changes the data", async () => {
    const gateway = fakeGateway();
    gateway.createTransfer.mockRejectedValueOnce(new ApiFailure("Sin conexión", { kind: "network" }));
    const user = await login(gateway);
    await fillForm(user, "850000");
    await submit(user);
    await user.click(await screen.findByRole("button", { name: "Cancelar" }));

    await fillForm(user, "900000");
    await submit(user);

    await screen.findByRole("heading", { name: "Transferencia registrada" });
    const [first, second] = gateway.createTransfer.mock.calls.map(call => call[1] as string);
    expect(first).not.toBe(second);
  });

  it("should use a NEW key for a new transfer after a successful one", async () => {
    const gateway = fakeGateway();
    const user = await login(gateway);
    await fillForm(user, "5000");
    await submit(user);
    await user.click(await screen.findByRole("button", { name: "Nueva transferencia" }));

    await fillForm(user, "5000");
    await submit(user);

    await screen.findByRole("heading", { name: "Transferencia registrada" });
    const [first, second] = gateway.createTransfer.mock.calls.map(call => call[1] as string);
    expect(first).not.toBe(second);
  });
});

describe("Transfer screen - session (5 min server, WCAG 2.2.1)", () => {
  it("should warn before expiry and let the user extend the session without losing the form", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const gateway = fakeGateway();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await login(gateway);
    await fillForm(user, "5000");

    await act(async () => vi.advanceTimersByTimeAsync(SESSION_WARNING_AFTER_MS + 1000));

    const dialog = await screen.findByRole("alertdialog", { name: "¿Sigues ahí?" });
    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveAccessibleDescription(/tu sesión está por vencer/i);
    expect(screen.getByRole("button", { name: "Seguir en sesión" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Seguir en sesión" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(gateway.getAccounts).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText(/monto/i)).toHaveValue("5000");
  });

  it("should show an expired-session notice on 401, keep the form data and restart the session on demand", async () => {
    const gateway = fakeGateway();
    const user = await login(gateway);
    await fillForm(user, "5000");
    gateway.createTransfer.mockRejectedValueOnce(
      new ApiFailure("Sesión vencida", { kind: "http", status: 401, code: "NO_AUTENTICADO" }),
    );

    await submit(user);
    expect(await screen.findByRole("alertdialog", { name: "Tu sesión venció" })).toBeInTheDocument();
    expect(screen.getByLabelText(/monto/i)).toHaveValue("5000");
    await user.click(screen.getByRole("button", { name: "Reiniciar sesión" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });
});

describe("Transfer screen - sensitive data", () => {
  it("should never write the token or transfer data to localStorage, sessionStorage or IndexedDB", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const openDb = vi.fn();
    vi.stubGlobal("indexedDB", { open: openDb });
    const user = await login(fakeGateway());
    await fillForm(user, "850000", "Arriendo");
    await submit(user);
    await screen.findByRole("heading", { name: "Transferencia registrada" });

    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length + sessionStorage.length).toBe(0);
    expect(openDb).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("should mask the token input and never render a full account number", async () => {
    const user = userEvent.setup();
    const { container } = render(<App gateway={fakeGateway()} />);
    expect(screen.getByLabelText(/token de acceso/i)).toHaveAttribute("type", "password");
    await user.type(screen.getByLabelText(/token de acceso/i), "tok");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    await screen.findByRole("heading", { name: "Tu cupo de hoy" });

    expect(container.innerHTML).not.toMatch(/0012004821/);
    expect(container.innerHTML).not.toMatch(/dangerouslySetInnerHTML/);
  });
});

describe("Transfer screen - accessibility (axe, WCAG 2.2 AA rules)", () => {
  it("should have no violations on the login panel", async () => {
    const { container } = render(<App gateway={fakeGateway()} />);

    await expectNoViolations(container);
  });

  it("should have no violations in the loaded form, with validation errors, and on the receipt", async () => {
    const { container } = render(<App gateway={fakeGateway()} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/token de acceso/i), "tok");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    await screen.findByRole("heading", { name: "Tu cupo de hoy" });
    await expectNoViolations(container);

    await submit(user);
    await screen.findByText("Ingresa el monto");
    await expectNoViolations(container);

    await fillForm(user, "5000");
    await submit(user);
    await screen.findByRole("heading", { name: "Transferencia registrada" });
    await expectNoViolations(container);
  });

  it("should have no violations in the uncertain-outcome state", async () => {
    const gateway = fakeGateway();
    gateway.createTransfer.mockRejectedValue(new ApiFailure("Sin conexión", { kind: "network" }));
    const { container } = render(<App gateway={gateway} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/token de acceso/i), "tok");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    await screen.findByRole("heading", { name: "Tu cupo de hoy" });
    await fillForm(user, "5000");
    await submit(user);
    await screen.findByRole("heading", { name: /no pudimos confirmar/i });

    await expectNoViolations(container);
  });

  it("should associate every control with a label and describe errors via aria-describedby", async () => {
    const user = await login(fakeGateway());
    await submit(user);

    const amount = await screen.findByLabelText(/monto/i);
    expect(amount.getAttribute("aria-describedby")).toMatch(/amount-hint amount-error/);
    expect(screen.getByRole("radio", { name: /Arriendo/ })).toBeRequired();
    expect(screen.getByRole("group", { name: /cuenta destino/i })).toHaveAttribute("aria-describedby", "account-error");
  });
});

describe("Transfer screen - unexpected failures", () => {
  it("should treat a non-API error as an uncertain outcome that can be retried", async () => {
    const gateway = fakeGateway();
    gateway.createTransfer.mockRejectedValueOnce(new Error("boom"));
    const user = await login(gateway);
    await fillForm(user, "5000");

    await submit(user);

    expect(await screen.findByText("Ocurrió un error inesperado.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});

describe("Transfer screen - session recovery", () => {
  it("should hide the expired notice and update the quota when a transfer succeeds after the session expired", async () => {
    const gateway = fakeGateway();
    const user = await login(gateway);
    await fillForm(user, "5000");
    gateway.createTransfer.mockRejectedValueOnce(new ApiFailure("Sesión vencida", { kind: "http", status: 401 }));
    await submit(user);
    await screen.findByRole("alertdialog", { name: "Tu sesión venció" });

    await submit(user);

    expect(await screen.findByRole("heading", { name: "Transferencia registrada" })).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});

describe("Transfer screen - logout", () => {
  it("should discard the token and return to the login panel when the user logs out", async () => {
    const gateway = fakeGateway();
    const user = await login(gateway);

    await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(screen.getByLabelText(/token de acceso/i)).toHaveValue("");
    expect(screen.queryByRole("heading", { name: "Tu cupo de hoy" })).not.toBeInTheDocument();
    expect(gateway.getAccounts).toHaveBeenCalledTimes(1);
  });
});

describe("Transfer screen - stale sessions and invalid tokens", () => {
  it("should retry once and load the screen when the first load hits a stale session (401)", async () => {
    const gateway = fakeGateway();
    gateway.getAccounts.mockRejectedValueOnce(new ApiFailure("Sesión vencida", { kind: "http", status: 401 }));

    await login(gateway);

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(gateway.getAccounts).toHaveBeenCalledTimes(2);
  });

  it("should go back to the login with a clear message when the token is invalid", async () => {
    const gateway = fakeGateway();
    gateway.getAccounts.mockRejectedValue(new ApiFailure("Token inválido", { kind: "http", status: 401 }));
    const user = userEvent.setup();
    render(<App gateway={gateway} />);
    await user.type(screen.getByLabelText(/token de acceso/i), "tok-falso");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByText(/no pudimos validar tu token/i)).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("should show the load error when the retry after a stale session fails for another reason", async () => {
    const gateway = fakeGateway();
    gateway.getAccounts
      .mockRejectedValueOnce(new ApiFailure("Sesión vencida", { kind: "http", status: 401 }))
      .mockRejectedValueOnce(new ApiFailure("Servicio no disponible", { kind: "http", status: 503 }));
    const user = userEvent.setup();
    render(<App gateway={gateway} />);
    await user.type(screen.getByLabelText(/token de acceso/i), "tok");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByText("Servicio no disponible")).toBeInTheDocument();
  });

  it("should keep the expired dialog when restarting the session answers 401 again", async () => {
    const gateway = fakeGateway();
    const user = await login(gateway);
    await fillForm(user, "5000");
    gateway.createTransfer.mockRejectedValueOnce(new ApiFailure("Sesión vencida", { kind: "http", status: 401 }));
    await submit(user);
    await screen.findByRole("alertdialog", { name: "Tu sesión venció" });
    gateway.getAccounts.mockRejectedValueOnce(new ApiFailure("Sesión vencida", { kind: "http", status: 401 }));

    await user.click(screen.getByRole("button", { name: "Reiniciar sesión" }));

    await waitFor(() => expect(gateway.getAccounts).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("alertdialog", { name: "Tu sesión venció" })).toBeInTheDocument();
  });

  it("should restart the session when Escape cancels the modal dialog instead of leaving it undecided", async () => {
    const gateway = fakeGateway();
    const user = await login(gateway);
    await fillForm(user, "5000");
    gateway.createTransfer.mockRejectedValueOnce(new ApiFailure("Sesión vencida", { kind: "http", status: 401 }));
    await submit(user);
    const dialog = await screen.findByRole("alertdialog", { name: "Tu sesión venció" });

    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(gateway.getAccounts).toHaveBeenCalledTimes(2);
  });
});
