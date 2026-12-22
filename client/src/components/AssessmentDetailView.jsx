import { AlertTriangle, CheckCircle2, HelpCircle, Info, ShieldAlert } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";
import { RiskBadge, OutdatedBadge } from "./Badges";
import { formatDateTime, formatDelta, formatNumber } from "../utils/format";

const MetricTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs shadow-xl">
      <p className="font-medium text-white">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="mt-0.5 text-slate-300">
          {entry.name}:{" "}
          <span className="font-mono font-semibold text-white">{entry.value}</span>
        </p>
      ))}
    </div>
  );
};

const ScoreRing = ({ score, riskLevel }) => {
  const isInsufficient = riskLevel === "Insufficient Data" || score === null || score === undefined;
  const clamped = isInsufficient ? 0 : Math.max(0, Math.min(100, Number(score)));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    riskLevel === "High"
      ? "#ef4444"
      : riskLevel === "Medium"
      ? "#f59e0b"
      : riskLevel === "Low"
      ? "#10b981"
      : "#64748b";

  return (
    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 110 110">
        <circle cx="55" cy="55" r={radius} stroke="#1e293b" strokeWidth="10" fill="none" />
        <circle
          cx="55"
          cy="55"
          r={radius}
          stroke={strokeColor}
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 450ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-bold text-white">
          {isInsufficient ? "N/A" : clamped}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-slate-400">
          {isInsufficient ? "No Score" : "/ 100"}
        </span>
      </div>
    </div>
  );
};

const AssessmentDetailView = ({ assessment, showCharts = true }) => {
  if (!assessment) return null;

  const before = assessment.beforeMetrics || {};
  const after = assessment.afterMetrics || {};
  const deltas = assessment.deltas;
  const triggered = assessment.triggeredRules || [];
  const isInsufficient = assessment.riskLevel === "Insufficient Data";

  const pctChartData = [
    {
      metric: "Error Rate (%)",
      Before: before.errorRate ?? null,
      After: after.errorRate ?? null
    },
    {
      metric: "CPU Util (%)",
      Before: before.cpuUtilization ?? null,
      After: after.cpuUtilization ?? null
    },
    {
      metric: "Success Rate (%)",
      Before: before.successRate ?? null,
      After: after.successRate ?? null
    }
  ];

  const latencyChartData = [
    {
      metric: "Avg Latency (ms)",
      Before: before.averageLatency ?? null,
      After: after.averageLatency ?? null
    }
  ];

  const comparisonRows = [
    {
      label: "Error Rate",
      unit: "%",
      beforeVal: before.errorRate,
      afterVal: after.errorRate,
      deltaStr: deltas ? formatDelta(deltas.errorRateDelta, " pp") : "—",
      ruleText: "Triggers if increase > 5 pp (+40)",
      triggered: triggered.some((r) => r.id === "error_rate_spike")
    },
    {
      label: "Average Latency",
      unit: " ms",
      beforeVal: before.averageLatency,
      afterVal: after.averageLatency,
      deltaStr: deltas
        ? `${formatDelta(deltas.latencyDeltaMs, " ms")} (${formatDelta(deltas.latencyIncreasePct, "%")})`
        : "—",
      ruleText: "Triggers if increase > 100% (+30)",
      triggered: triggered.some((r) => r.id === "latency_regression")
    },
    {
      label: "CPU Utilization",
      unit: "%",
      beforeVal: before.cpuUtilization,
      afterVal: after.cpuUtilization,
      deltaStr: deltas ? formatDelta(deltas.cpuDelta, " pp") : "—",
      ruleText: "Triggers if increase > 30 pp (+20)",
      triggered: triggered.some((r) => r.id === "cpu_spike")
    },
    {
      label: "Success Rate",
      unit: "%",
      beforeVal: before.successRate,
      afterVal: after.successRate,
      deltaStr: deltas ? formatDelta(deltas.successRateDelta, " pp") : "—",
      ruleText: "Triggers if after < 95% (+20)",
      triggered: triggered.some((r) => r.id === "low_success_rate")
    }
  ];

  const hasChartNumbers =
    !isInsufficient &&
    before.errorRate !== null &&
    after.errorRate !== null &&
    before.averageLatency !== null &&
    after.averageLatency !== null;

  return (
    <div className="space-y-5">
      {/* Summary banner */}
      <div className="rounded-xl border border-slate-800 bg-[#080d1a]/80 p-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <ScoreRing score={assessment.riskScore} riskLevel={assessment.riskLevel} />
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge level={assessment.riskLevel} score={assessment.riskScore} />
              <span className="rounded-md border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                Status: {assessment.status}
              </span>
              {assessment.outdated && <OutdatedBadge />}
              <span className="text-xs text-slate-500">
                Assessed {formatDateTime(assessment.assessedAt)}
              </span>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 px-3.5 py-2.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Recommendation
              </p>
              <p className="mt-0.5 text-sm font-medium text-white">{assessment.recommendation}</p>
            </div>

            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Info className="h-3.5 w-3.5 text-sky-400" />
              Advisory only — ReleaseGuard evaluates risk and never executes automatic rollbacks.
            </p>
          </div>
        </div>

        {assessment.notes && (
          <div className="mt-4 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
            <span className="font-medium text-slate-400">Assessment Notes:</span> {assessment.notes}
          </div>
        )}
      </div>

      {/* Missing data callout or Triggered rules */}
      {isInsufficient ? (
        <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
            <div>
              <p className="text-sm font-semibold text-white">Insufficient Data — No Risk Score Calculated</p>
              <p className="mt-1 text-xs text-slate-400">
                {assessment.issues?.[0] ||
                  "Complete both before and after metrics to run the deterministic risk calculation engine."}
              </p>
              {assessment.missingFields?.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {assessment.missingFields.map((field) => (
                    <span
                      key={field}
                      className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                    >
                      {field}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-[#080d1a]/70 p-4">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
            {triggered.length > 0 ? (
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
            Triggered Rules ({triggered.length})
          </h4>
          {triggered.length === 0 ? (
            <p className="mt-2 text-xs text-emerald-300/90">
              All four metrics stayed within safe regression thresholds.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {triggered.map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-rose-500/25 bg-rose-500/8 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-rose-200">{rule.label}</p>
                    <p className="text-[11px] text-slate-400">
                      {rule.condition} · Observed:{" "}
                      <span className="font-mono text-slate-200">{rule.actual}</span>
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md bg-rose-500/20 px-2 py-0.5 font-mono text-xs font-bold text-rose-300">
                    +{rule.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Detailed Metric Comparison Table */}
      <div className="overflow-hidden rounded-xl border border-slate-800">
        <div className="border-b border-slate-800 bg-slate-900/60 px-4 py-2.5">
          <h4 className="text-sm font-semibold text-white">Detailed Metric Comparison</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/40 uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Metric</th>
                <th className="px-4 py-2.5 font-medium">Before</th>
                <th className="px-4 py-2.5 font-medium">After</th>
                <th className="px-4 py-2.5 font-medium">Delta</th>
                <th className="px-4 py-2.5 font-medium">Rule Threshold</th>
                <th className="px-4 py-2.5 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {comparisonRows.map((row) => (
                <tr key={row.label} className="hover:bg-slate-800/20">
                  <td className="px-4 py-2.5 font-medium text-white">{row.label}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">
                    {formatNumber(row.beforeVal, 2, row.unit)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-white">
                    {formatNumber(row.afterVal, 2, row.unit)}
                  </td>
                  <td className={`px-4 py-2.5 font-mono ${row.triggered ? "text-rose-300" : "text-slate-300"}`}>
                    {row.deltaStr}
                  </td>
                  <td className="px-4 py-2.5 text-slate-400">{row.ruleText}</td>
                  <td className="px-4 py-2.5 text-right">
                    {isInsufficient ? (
                      <span className="text-slate-500">—</span>
                    ) : row.triggered ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                        <AlertTriangle className="h-3 w-3" />
                        Triggered
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Pass
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Before / After Comparison Charts */}
      {showCharts && hasChartNumbers && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-800 bg-[#080d1a]/70 p-4 lg:col-span-8">
            <h4 className="mb-3 text-sm font-semibold text-white">
              Percentage Metrics Comparison (Before vs After)
            </h4>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pctChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="metric" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip content={<MetricTooltip />} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="Before" fill="#38bdf8" radius={[4, 4, 0, 0]} maxBarSize={42} />
                  <Bar dataKey="After" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#080d1a]/70 p-4 lg:col-span-4">
            <h4 className="mb-3 text-sm font-semibold text-white">Average Latency (ms)</h4>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={latencyChartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="metric" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip content={<MetricTooltip />} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="Before" fill="#38bdf8" radius={[4, 4, 0, 0]} maxBarSize={48} />
                  <Bar dataKey="After" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssessmentDetailView;
