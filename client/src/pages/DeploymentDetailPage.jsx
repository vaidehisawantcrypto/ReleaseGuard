import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Play, Save, History, AlertTriangle, GitCommit, Calendar, RotateCcw } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { Spinner, Alert } from "../components/Feedback";
import { EnvBadge, HealthText, RiskBadge, OutdatedBadge } from "../components/Badges";
import AssessmentDetailView from "../components/AssessmentDetailView";
import { formatDateTime } from "../utils/format";

const emptyMetrics = {
  errorRate: "",
  averageLatency: "",
  cpuUtilization: "",
  successRate: "",
  requestCount: ""
};

const toFormValues = (doc) => {
  if (!doc) return { ...emptyMetrics };
  return {
    errorRate: doc.errorRate ?? "",
    averageLatency: doc.averageLatency ?? "",
    cpuUtilization: doc.cpuUtilization ?? "",
    successRate: doc.successRate ?? "",
    requestCount: doc.requestCount ?? ""
  };
};

const hasAnyValue = (obj) =>
  ["errorRate", "averageLatency", "cpuUtilization", "successRate"].some(
    (k) => obj[k] !== "" && obj[k] !== null && obj[k] !== undefined
  );

const MetricFields = ({ title, subtitle, values, onChange, accent = "sky" }) => {
  const accentRing = accent === "amber" ? "border-amber-500/25" : "border-sky-500/25";
  const badgeCls =
    accent === "amber"
      ? "bg-amber-500/12 text-amber-300"
      : "bg-sky-500/12 text-sky-300";

  return (
    <div className={`rounded-xl border ${accentRing} bg-[#080d1a]/75 p-4`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${badgeCls}`}>
            {title}
          </span>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...emptyMetrics })}
          className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
        >
          Clear
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-slate-300">Error Rate (%)</label>
          <input
            type="number"
            step="any"
            min="0"
            max="100"
            className="input-dark font-mono"
            placeholder="0.5"
            value={values.errorRate}
            onChange={(e) => onChange({ ...values, errorRate: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-300">Average Latency (ms)</label>
          <input
            type="number"
            step="any"
            min="0.01"
            className="input-dark font-mono"
            placeholder="120"
            value={values.averageLatency}
            onChange={(e) => onChange({ ...values, averageLatency: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-300">CPU Utilization (%)</label>
          <input
            type="number"
            step="any"
            min="0"
            max="100"
            className="input-dark font-mono"
            placeholder="42"
            value={values.cpuUtilization}
            onChange={(e) => onChange({ ...values, cpuUtilization: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-300">Success Rate (%)</label>
          <input
            type="number"
            step="any"
            min="0"
            max="100"
            className="input-dark font-mono"
            placeholder="99.5"
            value={values.successRate}
            onChange={(e) => onChange({ ...values, successRate: e.target.value })}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs text-slate-400">Request Count (optional)</label>
          <input
            type="number"
            step="1"
            min="0"
            className="input-dark font-mono"
            placeholder="e.g., 50000"
            value={values.requestCount}
            onChange={(e) => onChange({ ...values, requestCount: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
};

const DeploymentDetailPage = () => {
  const { id } = useParams();
  const [deployment, setDeployment] = useState(null);
  const [before, setBefore] = useState({ ...emptyMetrics });
  const [after, setAfter] = useState({ ...emptyMetrics });
  const [notes, setNotes] = useState("");
  const [selectedAssessment, setSelectedAssessment] = useState(null);

  const [loading, setLoading] = useState(true);
  const [savingMetrics, setSavingMetrics] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadDeployment = useCallback(async (preserveSelection = false) => {
    setError("");
    try {
      const { data } = await api.get(`/deployments/${id}`);
      setDeployment(data);
      setBefore(toFormValues(data.metrics?.before));
      setAfter(toFormValues(data.metrics?.after));
      if (!preserveSelection) {
        setSelectedAssessment(
          data.latestAssessment ? { ...data.latestAssessment, outdated: data.outdated } : null
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load deployment details."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDeployment(false);
  }, [loadDeployment]);

  const applyPreset = (type) => {
    setSuccess("");
    setError("");
    if (type === "healthy") {
      setBefore({ errorRate: "0.4", averageLatency: "110", cpuUtilization: "40", successRate: "99.6", requestCount: "45000" });
      setAfter({ errorRate: "0.5", averageLatency: "118", cpuUtilization: "43", successRate: "99.5", requestCount: "46200" });
      setNotes("Example healthy deployment scenario.");
    } else if (type === "moderate") {
      setBefore({ errorRate: "0.6", averageLatency: "120", cpuUtilization: "42", successRate: "99.4", requestCount: "38000" });
      setAfter({ errorRate: "1.2", averageLatency: "275", cpuUtilization: "55", successRate: "97.8", requestCount: "37500" });
      setNotes("Example moderate regression scenario (latency > 100%).");
    } else if (type === "high") {
      setBefore({ errorRate: "0.5", averageLatency: "120", cpuUtilization: "44", successRate: "99.5", requestCount: "50000" });
      setAfter({ errorRate: "8.2", averageLatency: "320", cpuUtilization: "82", successRate: "91.0", requestCount: "48200" });
      setNotes("Example high-risk regression scenario (multiple thresholds breached).");
    } else if (type === "missing") {
      setBefore({ errorRate: "0.5", averageLatency: "120", cpuUtilization: "44", successRate: "99.5", requestCount: "" });
      setAfter({ ...emptyMetrics });
      setNotes("Example missing-data scenario (after metrics omitted).");
    }
  };

  const handleSaveMetrics = async () => {
    setError("");
    setSuccess("");
    const payload = {};
    if (hasAnyValue(before)) payload.before = before;
    if (hasAnyValue(after)) payload.after = after;

    if (!payload.before && !payload.after) {
      setError("Enter before and/or after metric values before saving.");
      return;
    }

    setSavingMetrics(true);
    try {
      await api.put(`/deployments/${id}/metrics`, payload);
      setSuccess("Performance metrics saved to MongoDB. Re-run assessment if you modified evaluated metrics.");
      await loadDeployment(false);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save metrics."));
    } finally {
      setSavingMetrics(false);
    }
  };

  const handleRunAssessment = async () => {
    setError("");
    setSuccess("");
    setRunning(true);
    try {
      const payload = {
        deploymentId: id,
        notes: notes.trim(),
        saveMetrics: true,
        beforeMetrics: hasAnyValue(before) ? before : null,
        afterMetrics: hasAnyValue(after) ? after : null
      };
      const { data } = await api.post("/assessments", payload);
      setNotes("");
      setSuccess(
        data.riskLevel === "Insufficient Data"
          ? "Assessment recorded as Insufficient Data (no score calculated)."
          : `Assessment recorded: ${data.riskLevel} risk (score ${data.riskScore}/100).`
      );
      await loadDeployment(false);
      setSelectedAssessment(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to run risk assessment."));
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <Spinner label="Loading deployment & metrics..." />;

  if (!deployment) {
    return (
      <div className="space-y-4">
        <Alert type="error" message={error || "Deployment not found."} />
        <Link to="/deployments" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          Back to Deployments
        </Link>
      </div>
    );
  }

  const assessments = deployment.assessments || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <Link
          to="/deployments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-sky-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Deployments
        </Link>

        <div className="card-surface flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-white">{deployment.serviceName}</h1>
              <span className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 font-mono text-sm font-semibold text-sky-300">
                {deployment.version}
              </span>
              <EnvBadge environment={deployment.environment} />
              {deployment.outdated && <OutdatedBadge />}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDateTime(deployment.deployedAt)}
              </span>
              {deployment.commitSha && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <GitCommit className="h-3.5 w-3.5" />
                  {deployment.commitSha}
                </span>
              )}
              <span>
                Health: <HealthText health={deployment.health} />
              </span>
            </div>
            {deployment.releaseNotes && (
              <p className="mt-2 text-xs text-slate-300">{deployment.releaseNotes}</p>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-start gap-1.5 lg:items-end">
            <span className="text-[11px] uppercase tracking-wider text-slate-500">Latest Risk</span>
            <RiskBadge
              level={deployment.latestAssessment?.riskLevel || "Not Assessed"}
              score={deployment.latestAssessment?.riskScore}
            />
          </div>
        </div>
      </div>

      {deployment.outdated && (
        <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Metrics have been updated since the latest assessment. Run a reassessment to append an up-to-date evaluation while preserving history.
          </span>
        </div>
      )}

      <Alert type="error" message={error} onDismiss={() => setError("")} />
      <Alert type="success" message={success} onDismiss={() => setSuccess("")} />

      {/* Metrics Input & Assessment Runner */}
      <div className="card-surface p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Before / After Performance Metrics</h2>
            <p className="text-xs text-slate-400">
              Enter baseline and post-release telemetry. Missing metrics produce an <span className="text-slate-200 font-medium">Insufficient Data</span> assessment without calculating a score.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="mr-1 text-slate-500">Fill Example:</span>
            <button type="button" onClick={() => applyPreset("healthy")} className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-emerald-300 hover:bg-emerald-500/20 cursor-pointer">
              Healthy
            </button>
            <button type="button" onClick={() => applyPreset("moderate")} className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-amber-300 hover:bg-amber-500/20 cursor-pointer">
              Moderate
            </button>
            <button type="button" onClick={() => applyPreset("high")} className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-rose-300 hover:bg-rose-500/20 cursor-pointer">
              High Risk
            </button>
            <button type="button" onClick={() => applyPreset("missing")} className="rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-slate-300 hover:bg-slate-700 cursor-pointer">
              Missing Data
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MetricFields
            title="Before Deployment"
            subtitle="Baseline performance prior to rollout (latency must be > 0 ms)"
            values={before}
            onChange={setBefore}
            accent="sky"
          />
          <MetricFields
            title="After Deployment"
            subtitle="Observed performance after rollout"
            values={after}
            onChange={setAfter}
            accent="amber"
          />
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Assessment Notes (optional)
            </label>
            <input
              type="text"
              className="input-dark"
              placeholder="e.g., Post-canary check 30 minutes after rollout"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveMetrics}
              disabled={savingMetrics || running}
              className="btn-secondary"
            >
              <Save className="h-4 w-4" />
              {savingMetrics ? "Saving..." : "Save Metrics Only"}
            </button>
            <button
              type="button"
              onClick={handleRunAssessment}
              disabled={running || savingMetrics}
              className="btn-primary"
            >
              {running ? <RotateCcw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {running ? "Evaluating..." : "Run Risk Assessment"}
            </button>
          </div>
        </div>
      </div>

      {/* Selected Assessment Detail + Charts */}
      {selectedAssessment && (
        <div className="card-surface p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Risk Assessment Result
                {selectedAssessment._id === deployment.latestAssessment?._id ? " (Latest)" : " (Historical Snapshot)"}
              </h2>
              <p className="text-xs text-slate-400">
                Calculated using immutable metric snapshots and stored thresholds.
              </p>
            </div>
            {selectedAssessment._id !== deployment.latestAssessment?._id && deployment.latestAssessment && (
              <button
                type="button"
                onClick={() =>
                  setSelectedAssessment({ ...deployment.latestAssessment, outdated: deployment.outdated })
                }
                className="text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                Jump to latest assessment →
              </button>
            )}
          </div>
          <AssessmentDetailView assessment={selectedAssessment} showCharts />
        </div>
      )}

      {/* Assessment History Timeline for this Deployment */}
      <div className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-sky-400" />
            <h2 className="text-base font-semibold text-white">Deployment Assessment History</h2>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-300">
              {assessments.length}
            </span>
          </div>
          <p className="text-xs text-slate-400">Every reassessment appends a new record</p>
        </div>

        {assessments.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-400">
            No assessments recorded yet. Enter metrics above and click &ldquo;Run Risk Assessment&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900/60 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Assessed At</th>
                  <th className="px-5 py-3 font-medium">Risk Level</th>
                  <th className="px-5 py-3 font-medium">Triggered Rules</th>
                  <th className="px-5 py-3 font-medium">Recommendation</th>
                  <th className="px-5 py-3 text-right font-medium">Snapshot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {assessments.map((item, idx) => {
                  const isSelected = selectedAssessment?._id === item._id;
                  const isLatest = idx === 0;
                  return (
                    <tr
                      key={item._id}
                      className={`transition ${isSelected ? "bg-sky-500/8" : "hover:bg-slate-800/30"}`}
                    >
                      <td className="px-5 py-3 text-xs text-slate-300 whitespace-nowrap">
                        {formatDateTime(item.assessedAt)}
                        {isLatest && (
                          <span className="ml-2 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
                            Latest
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1.5">
                          <RiskBadge level={item.riskLevel} score={item.riskScore} />
                          {isLatest && deployment.outdated && <OutdatedBadge />}
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-300">
                        {item.riskLevel === "Insufficient Data"
                          ? "—"
                          : `${item.triggeredRules?.length || 0} / 4`}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-400 max-w-sm truncate">
                        {item.recommendation}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedAssessment({
                              ...item,
                              outdated: isLatest ? deployment.outdated : false
                            })
                          }
                          className={`text-xs font-medium cursor-pointer ${
                            isSelected ? "text-sky-300" : "text-sky-400 hover:text-sky-300"
                          }`}
                        >
                          {isSelected ? "Viewing" : "Inspect"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default DeploymentDetailPage;
