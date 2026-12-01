export type Segment = "individual" | "sme" | "enterprise";

export interface Customer {
  readonly id: string;
  readonly segment: Segment;
  readonly dailyQuota: number;
}
