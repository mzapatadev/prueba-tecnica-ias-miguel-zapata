import { Request, Response, Router } from "express";
import { Customer } from "@model/Customer";
import { UnauthenticatedError } from "@model/errors";
import { CreateTransfer } from "@use-case/CreateTransfer";
import { GetRegisteredAccounts } from "@use-case/GetRegisteredAccounts";
import { CreateTransferDto } from "../dto/CreateTransferDto";
import { presentAccounts, presentReceipt } from "../presenters/Presenters";

const STATUS_CREATED = 201;

function customerOf(res: Response): Customer {
  const { customer } = res.locals;
  if (customer === undefined) {
    throw new UnauthenticatedError();
  }
  return customer;
}

// Las rutas son las del contrato del enunciado (4.2): /v1/cuentas-inscritas y /v1/transferencias.
export function buildV1Routes(getAccounts: GetRegisteredAccounts, createTransfer: CreateTransfer): Router {
  const router = Router();

  router.get("/cuentas-inscritas", (_req: Request, res: Response): void => {
    res.json(presentAccounts(getAccounts.execute(customerOf(res))));
  });

  router.post("/transferencias", async (req: Request, res: Response): Promise<void> => {
    const customer = customerOf(res);
    const dto = await CreateTransferDto.create(req.body, req.header("idempotency-key"));
    const { receipt, replayed } = createTransfer.execute({
      customer,
      idempotencyKey: dto.idempotencyKey,
      registeredAccountId: dto.registeredAccountId,
      amount: dto.amount,
      description: dto.description,
    });
    res.setHeader("Idempotent-Replayed", String(replayed));
    res.status(STATUS_CREATED).json(presentReceipt(receipt));
  });

  return router;
}
