import { afterEach, vi } from "vitest";
import { ApiFailure } from "@model/ApiFailure";
import { HttpTransferGateway, REQUEST_TIMEOUT_MS } from "@adapter/api/service/HttpTransferGateway";

const gateway = new HttpTransferGateway("http://api.test");

function mockFetch(response: Response | Error): ReturnType<typeof vi.fn> {
  const fn = vi.fn();
  if (response instanceof Error) {
    fn.mockRejectedValue(response);
  } else {
    fn.mockResolvedValue(response);
  }
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("HttpTransferGateway", () => {
  it("should send the trimmed description when present", async () => {
    const fetchMock = mockFetch(
      Response.json(
        { id: "tr_1", estado: "PENDIENTE", monto: 5000, diaContable: "d", cupoDisponible: 1 },
        { status: 201 },
      ),
    );

    await gateway.createTransfer("tok", "key-1", {
      registeredAccountId: "ci_01",
      amount: 5000,
      description: " Arriendo ",
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      cuentaInscritaId: "ci_01",
      monto: 5000,
      descripcion: "Arriendo",
    });
  });

  it("should map the API contract to the internal model and send the bearer token", async () => {
    const fetchMock = mockFetch(
      Response.json({
        diaContable: "2026-12-09",
        cupoDiario: 10,
        cupoDisponible: 5,
        cuentas: [
          { id: "ci_01", alias: "A", banco: "B", tipo: "AHORROS", numeroEnmascarado: "XXXX4821", titular: "T" },
        ],
      }),
    );

    const overview = await gateway.getAccounts("tok");

    expect(overview.accounts[0]).toMatchObject({ bank: "B", maskedNumber: "XXXX4821" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://api.test/v1/cuentas-inscritas");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer tok");
    expect(init.credentials).toBe("omit");
  });

  it("should send the Idempotency-Key header and omit an empty description", async () => {
    const fetchMock = mockFetch(
      Response.json(
        { id: "tr_1", estado: "PENDIENTE", monto: 5000, diaContable: "2026-12-09", cupoDisponible: 1 },
        { status: 201 },
      ),
    );

    const receipt = await gateway.createTransfer("tok", "key-1", {
      registeredAccountId: "ci_01",
      amount: 5000,
      description: "  ",
    });

    expect(receipt).toMatchObject({ id: "tr_1", status: "PENDIENTE" });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("key-1");
    expect(JSON.parse(init.body as string)).toEqual({ cuentaInscritaId: "ci_01", monto: 5000 });
  });

  it("should expose code, fields and available quota of a contract error", async () => {
    mockFetch(
      Response.json(
        { codigo: "CUPO_EXCEDIDO", mensaje: "Cupo", cupoDisponible: 3_500_000, campos: { monto: "x", raro: 1 } },
        { status: 422 },
      ),
    );

    const failure = await gateway.getAccounts("tok").then(
      () => null,
      (error: unknown) => error as ApiFailure,
    );

    expect(failure).toMatchObject({
      code: "CUPO_EXCEDIDO",
      status: 422,
      availableQuota: 3_500_000,
      isAmbiguous: false,
    });
    expect(failure?.fields).toEqual({ monto: "x" });
  });

  it("should not break on a gateway 504 without a body (the version 1 bug)", async () => {
    mockFetch(new Response(null, { status: 504 }));

    const failure = await gateway.getAccounts("tok").then(
      () => null,
      (error: unknown) => error as ApiFailure,
    );

    expect(failure).toBeInstanceOf(ApiFailure);
    expect(failure?.message).toBe("No pudimos completar la operación. Intenta de nuevo.");
    expect(failure?.isAmbiguous).toBe(true);
  });

  it("should not break on an HTML error page or a JSON body without message", async () => {
    mockFetch(new Response("<html>Bad gateway</html>", { status: 502 }));
    const html = await gateway.getAccounts("tok").then(
      () => null,
      (error: unknown) => error as ApiFailure,
    );
    mockFetch(Response.json({ otra: 1 }, { status: 503 }));
    const empty = await gateway.getAccounts("tok").then(
      () => null,
      (error: unknown) => error as ApiFailure,
    );

    expect([html?.isAmbiguous, empty?.isAmbiguous]).toEqual([true, true]);
  });

  it("should convert a network failure into an ambiguous ApiFailure", async () => {
    mockFetch(new TypeError("Failed to fetch"));

    const failure = await gateway.getAccounts("tok").then(
      () => null,
      (error: unknown) => error as ApiFailure,
    );

    expect(failure).toMatchObject({ kind: "network", isAmbiguous: true });
  });

  it("should abort and report a timeout when the API does not answer", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) =>
            init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))),
          ),
      ),
    );

    const pending = gateway.getAccounts("tok").then(
      () => null,
      (error: unknown) => error as ApiFailure,
    );
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);

    expect(await pending).toMatchObject({ kind: "timeout", isAmbiguous: true });
  });
});
