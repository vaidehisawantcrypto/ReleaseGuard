import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { History, Search, Eye, ExternalLink } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import Modal from "../components/Modal";
import { Spinner, Alert, EmptyState } from "../components/Feedback";
import { RiskBadge, EnvBadge, OutdatedBadge } from "../components/Badges";
import AssessmentDetailView from "../components/AssessmentDetailView";
import { formatDateTime } from "../utils/format";

const RISK_FILTERS = ["All", "High", "Medium", "Low", "Insufficient Data"];

const AssessmentsPage = () => {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("All");
  const [inspecting, setInspecting] = useState(null);

  const loadAssessments = useCallback(async () => {
    setError("");
    try {
      const params = {};
      if (riskFilter !== "All") params.riskLevel = riskFilter;
      if (search.trim()) params.search = search.trim();
      const { data } = await api.get("/assessments", { params });
      setAssessments(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load assessment history."));
    } finally {
      setLoading(false);
    }
  }, [riskFilter, search]);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Assessment History</h1>
        <p className="mt-1 text-sm text-slate-400">
          Immutable audit log of every deployment risk evaluation, metric snapshot, and recommendation.
        </p>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError("")} />

      <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            className="input-dark pl-9"
            placeholder="Search by service, version, environment, or recommendation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {RISK_FILTERS.map((risk) => (
            <button
              key={risk}
              type="button"
              onClick={() => setRiskFilter(risk)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                riskFilter === risk
                  ? "bg-sky-500/15 text-sky-300 border border-sky-500/35"
                  : "bg-slate-800/60 text-slate-400 border border-slate-700/60 hover:text-slate-200"
              }`}
            >
              {risk}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading assessment history..." />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={History}
          title="No assessments recorded"
          description="Open any deployment to record before/after metrics and run your first risk assessment."
          action={
            <Link to="/deployments" className="btn-primary">
              Go to Deployments
            </Link>
          }
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900/60 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Deployment</th>
                  <th className="px-5 py-3 font-medium">Environment</th>
                  <th className="px-5 py-3 font-medium">Risk Assessment</th>
                  <th className="px-5 py-3 font-medium">Triggered</th>
                  <th className="px-5 py-3 font-medium">Recommendation</th>
                  <th className="px-5 py-3 font-medium">Assessed At</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {assessments.map((a) => (
                  <tr key={a._id} className="transition hover:bg-slate-800/30">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-white">{a.deploymentId?.serviceName || "Unknown"}</p>
                      <p className="font-mono text-xs text-slate-400">{a.deploymentId?.version || "—"}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      {a.deploymentId?.environment ? (
                        <EnvBadge environment={a.deploymentId.environment} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <RiskBadge level={a.riskLevel} score={a.riskScore} />
                        {a.outdated && <OutdatedBadge />}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                      {a.riskLevel === "Insufficient Data" ? "—" : `${a.triggeredRules?.length || 0} / 4`}
                    </td>
                    <td className="px-5 py-3.5 max-w-xs truncate text-xs text-slate-400">
                      {a.recommendation}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTime(a.assessedAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInspecting(a)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                        {a.deploymentId?._id && (
                          <Link
                            to={`/deployments/${a.deploymentId._id}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                            title="Open deployment"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={
          inspecting
            ? `${inspecting.deploymentId?.serviceName || "Deployment"} ${inspecting.deploymentId?.version || ""}`
            : ""
        }
        subtitle={
          inspecting
            ? `Assessment Snapshot · Rules v${inspecting.thresholds?.version || "1.0.0"}`
            : ""
        }
        maxWidth="max-w-4xl"
      >
        {inspecting && <AssessmentDetailView assessment={inspecting} showCharts />}
      </Modal>
    </div>
  );
};

export default AssessmentsPage;
