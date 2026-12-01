import { NextFunction, Request, Response } from "express";
import { Customer } from "@model/Customer";
import { AuthenticateRequest } from "@use-case/AuthenticateRequest";

declare module "express-serve-static-core" {
  interface Locals {
    customer?: Customer;
    requestId?: string;
  }
}

const BEARER_SCHEME = "bearer";

function extractToken(header: string | undefined): string | undefined {
  if (header === undefined) {
    return undefined;
  }
  const [scheme, token, ...rest] = header.trim().split(" ");
  const valid = scheme?.toLowerCase() === BEARER_SCHEME && Boolean(token) && rest.length === 0;
  return valid ? token : undefined;
}

export function authenticate(authenticator: AuthenticateRequest) {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.locals.customer = authenticator.execute(extractToken(req.header("authorization")));
    next();
  };
}
