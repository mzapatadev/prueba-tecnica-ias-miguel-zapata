import { SessionStore } from "@gateway/SessionStore";

export class InMemorySessionStore implements SessionStore {
  private readonly activity = new Map<string, Date>();

  lastActivity(token: string): Date | undefined {
    return this.activity.get(token);
  }

  recordActivity(token: string, instant: Date): void {
    this.activity.set(token, instant);
  }

  close(token: string): void {
    this.activity.delete(token);
  }
}
