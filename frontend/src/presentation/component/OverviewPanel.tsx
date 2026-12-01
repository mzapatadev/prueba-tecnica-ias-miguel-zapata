import { AccountsOverview } from "@model/transfers";
import { formatAccountingDay, formatPesos } from "@utils/format";

const PERCENT = 100;

export function OverviewPanel({ overview }: Readonly<{ overview: AccountsOverview }>): JSX.Element {
  const used = Math.max(overview.dailyQuota - overview.availableQuota, 0);
  const usedPercent = Math.round((used / Math.max(overview.dailyQuota, 1)) * PERCENT);
  return (
    <section aria-labelledby="overview-title" className="quota-card">
      <h2 id="overview-title" className="quota-label">
        Tu cupo de hoy
      </h2>
      <p className="quota-amount">{formatPesos(overview.availableQuota)}</p>
      <p className="quota-caption">disponible para transferir</p>
      <div
        className="quota-bar"
        role="progressbar"
        aria-label="Cupo diario usado"
        aria-valuemin={0}
        aria-valuemax={PERCENT}
        aria-valuenow={usedPercent}
        aria-valuetext={`${usedPercent} % usado`}
      >
        <span className="quota-bar-fill" style={{ width: `${usedPercent}%` }} />
      </div>
      <dl className="quota-details">
        <div>
          <dt>Cupo diario</dt>
          <dd>{formatPesos(overview.dailyQuota)}</dd>
        </div>
        <div>
          <dt>Día contable</dt>
          <dd>{formatAccountingDay(overview.accountingDay)}</dd>
        </div>
      </dl>
    </section>
  );
}
