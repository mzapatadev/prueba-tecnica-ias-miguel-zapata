export interface SessionStore {
  lastActivity(token: string): Date | undefined;
  recordActivity(token: string, instant: Date): void;
  close(token: string): void;
}
