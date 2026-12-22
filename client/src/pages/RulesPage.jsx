import { useEffect, useState } from "react";
import { BookOpen, ShieldCheck, AlertTriangle, Info } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { Spinner, Alert } from "../components/Feedback";
import { RiskBadge } from "../components/Badges";

const RulesPage = () => {
  const [rules, setRules] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/risk-rules")
      .then((res) => setRules(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to load risk rules.")))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner label="Loading risk engine configuration..." />;

  const weights = rules?.weights || {};
  const thresholds = rules?.thresholds || {};
  const recs = rules?.recommendations || {};

  const ruleRows = [
    {
      metric: "Error Rate",
      condition: `Increase greater than ${thresholds.errorRateIncreaseGt ?? 5} percentage points`,
      formula: "after.errorRate - before.errorRate > 5",
      points: weights.errorRate ?? 40
    },
    {
      metric: "Average Latency",
      condition: `Increase greater than ${thresholds.latencyIncreasePctGt ?? 100}%`,
      formula: "((after.averageLatency - before.averageLatency) / before.averageLatency) * 100 > 100",
      points: weights.latency ?? 30
    },
    {
      metric: "CPU Utilization",
      condition: `Increase greater than ${thresholds.cpuIncreaseGt ?? 30} percentage points`,
      formula: "after.cpuUtilization - before.cpuUtilization > 30",
      points: weights.cpu ?? 20
    },
    {
      metric: "Success Rate",
      condition: `Post-release value below ${thresholds.successRateLt ?? 95}%`,
      formula: "after.successRate < 95",
      points: weights.successRate ?? 20
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Risk Engine Rules & Methodology</h1>
        <p className="mt-1 text-sm text-slate-400">
          Transparent, deterministic rules loaded directly from <span className="font-mono text-slate-300">server/config/riskRules.js</span> (v{rules?.version || "1.0.0"}).
        </p>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError("")} />

      <div className="card-surface overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-4">
          <BookOpen className="h-4 w-4 text-sky-400" />
          <h2 className="text-base font-semibold text-white">Scoring Rules (Maximum Score: {rules?.maxScore ?? 100})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900/60 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Metric</th>
                <th className="px-5 py-3 font-medium">Condition</th>
                <th className="px-5 py-3 font-medium">Expression</th>
                <th className="px-5 py-3 text-right font-medium">Weight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {ruleRows.map((row) => (
                <tr key={row.metric}>
                  <td className="px-5 py-3.5 font-medium text-white">{row.metric}</td>
                  <td className="px-5 py-3.5 text-slate-300">{row.condition}</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-sky-300">{row.formula}</td>
                  <td className="px-5 py-3.5 text-right font-mono font-bold text-rose-300">+{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { level: "Low", range: "0 – 29", health: "Healthy", rec: recs.Low || "Monitor" },
          { level: "Medium", range: "30 – 59", health: "Investigate", rec: recs.Medium || "Investigate" },
          {
            level: "High",
            range: "60 – 100",
            health: "High Risk",
            rec: recs.High || "Investigate immediately and consider rollback if regression is confirmed."
          }
        ].map((cat) => (
          <div key={cat.level} className="card-surface p-5">
            <div className="flex items-center justify-between">
              <RiskBadge level={cat.level} />
              <span className="font-mono text-xs text-slate-400">Score {cat.range}</span>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              Service health state: <span className="font-medium text-white">{cat.health}</span>
            </p>
            <p className="mt-2 text-sm text-slate-200">{cat.rec}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card-surface p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Missing Data & Safety Policy
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            <li>• If any required before/after metric is missing or non-finite, the engine returns <strong>Insufficient Data</strong> with <code>riskScore: null</code> so missing telemetry never looks healthy.</li>
            <li>• Differences are rounded to 4 decimal places before threshold comparison to avoid floating-point errors.</li>
            <li>• Baseline latency of 0 is rejected by input validation and guarded in the risk engine to prevent division by zero.</li>
            <li>• ReleaseGuard is strictly advisory and <strong>never performs an automatic rollback</strong>.</li>
          </ul>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Documented Rule Limitations
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            <li>• A success rate below 95% on its own adds +20 points, which falls into the <strong>Low</strong> (0–29) band.</li>
            <li>• The success rate rule evaluates only the post-release value, even if baseline success rate was already below 95%.</li>
            <li>• Latency that <em>exactly</em> doubles (+100%) does not trigger the rule because the condition specifies &ldquo;greater than 100%&rdquo;.</li>
          </ul>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-sky-500/20 bg-sky-500/5 px-4 py-3 text-xs text-sky-200/90">
        <Info className="h-4 w-4 shrink-0" />
        <span>
          Every assessment stores a copy of the exact metric snapshots and rule thresholds used, so historical evaluations remain explainable even if rules evolve.
        </span>
      </div>
    </div>
  );
};

export default RulesPage;
