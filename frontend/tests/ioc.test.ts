import { afterEach, vi } from "vitest";
import { HttpTransferGateway } from "@adapter/api/service/HttpTransferGateway";
import { createGateway } from "@config/ioc";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("createGateway", () => {
  it("should build the HTTP gateway with the configured API URL", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.cordillera.test");
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ diaContable: "d", cupoDiario: 1, cupoDisponible: 1, cuentas: [] }));
    vi.stubGlobal("fetch", fetchMock);

    const gateway = createGateway();
    await gateway.getAccounts("tok");

    expect(gateway).toBeInstanceOf(HttpTransferGateway);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.cordillera.test/v1/cuentas-inscritas");
  });

  it("should default to the local API when no URL is configured", async () => {
    vi.stubEnv("VITE_API_BASE_URL", undefined);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ diaContable: "d", cupoDiario: 1, cupoDisponible: 1, cuentas: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await createGateway().getAccounts("tok");

    expect(fetchMock.mock.calls[0]?.[0]).toBe("http://localhost:3000/v1/cuentas-inscritas");
  });
});
