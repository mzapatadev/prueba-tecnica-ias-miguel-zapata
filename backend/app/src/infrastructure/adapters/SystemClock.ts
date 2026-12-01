import { Clock } from "@gateway/Clock";

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
