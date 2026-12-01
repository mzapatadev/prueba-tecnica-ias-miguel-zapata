import { useCallback, useEffect, useRef, useState } from "react";
import { TransferGateway } from "@gateway/TransferGateway";
import { ApiFailure } from "@model/ApiFailure";
import { AccountsOverview, TransferInput, TransferReceipt } from "@model/transfers";
import { IntentKey } from "@use-case/IntentKey";

export type OverviewState =
  | { status: "loading" }
  | { status: "ready"; data: AccountsOverview }
  | { status: "error"; message: string }
  | { status: "expired"; data: AccountsOverview | null };

export type SubmissionState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success"; receipt: TransferReceipt }
  | { status: "failed"; failure: ApiFailure };

const QUOTA_EXCEEDED = "CUPO_EXCEDIDO";
const UNEXPECTED_MESSAGE = "Ocurrió un error inesperado.";

function toFailure(error: unknown): ApiFailure {
  return error instanceof ApiFailure
    ? error
    : new ApiFailure(UNEXPECTED_MESSAGE, { kind: "network" }, { cause: error });
}

export function overviewData(overview: OverviewState): AccountsOverview | null {
  return overview.status === "ready" || overview.status === "expired" ? overview.data : null;
}

export interface TransferScreen {
  overview: OverviewState;
  submission: SubmissionState;
  lastActivityAt: number;
  refresh: (isFirstLoad?: boolean) => Promise<void>;
  submit: (input: TransferInput) => Promise<void>;
  retry: () => Promise<void>;
  discardFailure: () => void;
  startOver: () => void;
}

export function useTransferScreen(gateway: TransferGateway, token: string, onInvalidToken: () => void): TransferScreen {
  const [overview, setOverview] = useState<OverviewState>({ status: "loading" });
  const [submission, setSubmission] = useState<SubmissionState>({ status: "idle" });
  const [lastActivityAt, setLastActivityAt] = useState(() => Date.now());
  const intentKey = useRef(new IntentKey());
  const lastInput = useRef<TransferInput | null>(null);

  const touch = useCallback((): void => setLastActivityAt(Date.now()), []);

  // Recién ingresado, un 401 puede venir de una sesión anterior del mismo token que ya venció: el servidor la
  // descarta en esa respuesta y la siguiente petición abre una nueva. Si vuelve a dar 401, el token es inválido.
  const retryFirstLoad = useCallback(async (): Promise<void> => {
    try {
      setOverview({ status: "ready", data: await gateway.getAccounts(token) });
    } catch (error) {
      const failure = toFailure(error);
      if (failure.isSessionExpired) {
        onInvalidToken();
        return;
      }
      setOverview({ status: "error", message: failure.message });
    }
  }, [gateway, token, onInvalidToken]);

  const refresh = useCallback(
    async (isFirstLoad = false): Promise<void> => {
      try {
        const data = await gateway.getAccounts(token);
        setOverview({ status: "ready", data });
      } catch (error) {
        const failure = toFailure(error);
        if (isFirstLoad && failure.isSessionExpired) {
          await retryFirstLoad();
          return;
        }
        setOverview(current =>
          failure.isSessionExpired
            ? { status: "expired", data: overviewData(current) }
            : { status: "error", message: failure.message },
        );
      } finally {
        touch();
      }
    },
    [gateway, token, touch, retryFirstLoad],
  );

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  const updateQuota = useCallback((availableQuota: number): void => {
    // Solo se llama tras enviar el formulario, que únicamente existe cuando ya hay datos cargados; un éxito
    // también confirma que la sesión volvió a estar activa, por eso el estado pasa a "ready".
    setOverview(current => ({
      status: "ready",
      data: { ...(overviewData(current) as AccountsOverview), availableQuota },
    }));
  }, []);

  const send = useCallback(
    async (input: TransferInput): Promise<void> => {
      lastInput.current = input;
      setSubmission({ status: "submitting" });
      try {
        const receipt = await gateway.createTransfer(token, intentKey.current.keyFor(input), input);
        intentKey.current.complete();
        updateQuota(receipt.availableQuota);
        setSubmission({ status: "success", receipt });
      } catch (error) {
        const failure = toFailure(error);
        if (failure.isSessionExpired) {
          setOverview(current => ({ status: "expired", data: overviewData(current) }));
        }
        if (failure.code === QUOTA_EXCEEDED && failure.availableQuota !== null) {
          updateQuota(failure.availableQuota);
        }
        setSubmission({ status: "failed", failure });
      } finally {
        touch();
      }
    },
    [gateway, token, touch, updateQuota],
  );

  const retry = useCallback(async (): Promise<void> => {
    if (lastInput.current !== null) {
      await send(lastInput.current);
    }
  }, [send]);

  // Descartar el fallo conserva la clave: si el usuario repite exactamente lo mismo, el servidor la reconoce.
  const discardFailure = useCallback((): void => setSubmission({ status: "idle" }), []);
  const startOver = useCallback((): void => {
    lastInput.current = null;
    setSubmission({ status: "idle" });
  }, []);

  return { overview, submission, lastActivityAt, refresh, submit: send, retry, discardFailure, startOver };
}
