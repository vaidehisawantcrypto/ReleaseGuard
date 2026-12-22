import { RISK_STYLES, ENV_STYLES, HEALTH_STYLES } from "../utils/format";

export const RiskBadge = ({ level, score }) => {
  const key = level || "Not Assessed";
  const style = RISK_STYLES[key] || RISK_STYLES["Not Assessed"];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      <span>{key}</span>
      {typeof score === "number" && (
        <span className="font-mono text-[11px] opacity-85">({score})</span>
      )}
    </span>
  );
};

export const EnvBadge = ({ environment }) => {
  const style = ENV_STYLES[environment] || "bg-slate-500/10 text-slate-300 border border-slate-500/25";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${style}`}>
      {environment}
    </span>
  );
};

export const HealthText = ({ health }) => {
  const cls = HEALTH_STYLES[health] || "text-slate-400";
  return <span className={`text-xs font-medium ${cls}`}>{health || "Not assessed"}</span>;
};

export const OutdatedBadge = () => (
  <span
    title="Metrics changed after the latest assessment. Re-run assessment to refresh."
    className="inline-flex items-center gap-1 rounded-md border border-violet-500/35 bg-violet-500/12 px-2 py-0.5 text-[11px] font-medium text-violet-300"
  >
    Outdated
  </span>
);
