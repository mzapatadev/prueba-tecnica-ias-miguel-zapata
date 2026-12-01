import { AccountsOverview } from "@model/transfers";
import { formatAccountingDay, formatPesos } from "@utils/format";

export function OverviewPanel({ overview }: Readonly<{ overview: AccountsOverview }>): JSX.Element {
  return (
    <section aria-labelledby="overview-title" className="panel">
      <h2 id="overview-title">Tu cupo de hoy</h2>
      <dl className="summary">
        <div>
          <dt>Día contable</dt>
          <dd>{formatAccountingDay(overview.accountingDay)}</dd>
        </div>
        <div>
          <dt>Cupo diario</dt>
          <dd>{formatPesos(overview.dailyQuota)}</dd>
        </div>
        <div>
          <dt>Cupo disponible</dt>
          <dd>{formatPesos(overview.availableQuota)}</dd>
        </div>
      </dl>
    </section>
  );
}
