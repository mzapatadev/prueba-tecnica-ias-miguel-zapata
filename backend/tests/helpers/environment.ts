import { randomUUID } from "node:crypto";
import { Express } from "express";
import { buildContainer } from "@config/Container";
import { buildServer } from "@config/Server";
import { Clock } from "@gateway/Clock";
import { Connection, openDatabase } from "@adapter/sqlite/Database";

export const TOKEN_INDIVIDUAL = "tok-pruebas-10442";
export const TOKEN_ENTERPRISE = "tok-pruebas-20931";
export const TOKEN_ENTERPRISE_2 = "tok-pruebas-31007";

// Instante de las solicitudes de ejemplo del enunciado (miércoles 9-dic-2026, 10:00 hora de Colombia).
export const SAMPLE_INSTANT = "2026-12-09T15:00:00Z";

export class FixedClock implements Clock {
  constructor(private instant: Date) {}

  now(): Date {
    return this.instant;
  }

  set(iso: string): void {
    this.instant = new Date(iso);
  }
}

export interface TestEnvironment {
  app: Express;
  clock: FixedClock;
  connection: Connection;
}

export function createEnvironment(instantIso: string = SAMPLE_INSTANT): TestEnvironment {
  const clock = new FixedClock(new Date(instantIso));
  const connection = openDatabase(":memory:");
  const app = buildServer(buildContainer({ clock, connection }));
  return { app, clock, connection };
}

export const bearer = (token: string): string => `Bearer ${token}`;
export const newKey = (): string => randomUUID();
