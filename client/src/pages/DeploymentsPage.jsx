import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Search, Rocket, Trash2, CheckCircle2, CircleDashed, ArrowUpRight } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import Modal from "../components/Modal";
import { Spinner, Alert, EmptyState } from "../components/Feedback";
import { RiskBadge, EnvBadge, HealthText, OutdatedBadge } from "../components/Badges";
import { formatDateTime } from "../utils/format";

const RISK_FILTERS = ["All", "High", "Medium", "Low", "Insufficient Data", "Not Assessed"];
const ENV_FILTERS = ["All", "Production", "Staging", "Development"];

const DeploymentsPage = () => {
  const navigate = useNavigate();
  const [deployments, setDeployments] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [envFilter, setEnvFilter] = useState("All");
  const [riskFilter, setRiskFilter] = useState("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    serviceId: "",
    version: "",
    commitSha: "",
    releaseNotes: "",
    deployedAt: ""
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setError("");
    try {
      const params = {};
      if (envFilter !== "All") params.environment = envFilter;
      if (riskFilter !== "All") params.riskLevel = riskFilter;
      if (search.trim()) params.search = search.trim();

      const [depRes, svcRes] = await Promise.all([
        api.get("/deployments", { params }),
        api.get("/services")
      ]);
      setDeployments(depRes.data);
      setServices(svcRes.data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load deployments."));
    } finally {
      setLoading(false);
    }
  }, [envFilter, riskFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openRegister = () => {
    setFormError("");
    setForm({
      serviceId: services[0]?._id || "",
      version: "",
      commitSha: "",
      releaseNotes: "",
      deployedAt: new Date().toISOString().slice(0, 16)
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!form.serviceId) {
      setFormError("Please select a service first.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        serviceId: form.serviceId,
        version: form.version.trim(),
        commitSha: form.commitSha.trim(),
        releaseNotes: form.releaseNotes.trim(),
        deployedAt: form.deployedAt ? new Date(form.deployedAt).toISOString() : undefined
      };
      const { data } = await api.post("/deployments", payload);
      setModalOpen(false);
      setSuccess(`Registered deployment ${data.serviceName} ${data.version}.`);
      navigate(`/deployments/${data._id}`);
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not register deployment."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dep) => {
    if (!window.confirm(`Delete deployment ${dep.serviceName} ${dep.version}?`)) return;
    setError("");
    setSuccess("");
    try {
      await api.delete(`/deployments/${dep._id}`);
      setSuccess(`Deleted deployment ${dep.serviceName} ${dep.version}.`);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete deployment."));
    }
  };

  const selectedService = services.find((s) => s._id === form.serviceId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Deployments</h1>
          <p className="mt-1 text-sm text-slate-400">
            Register releases, track before/after telemetry coverage, and open any deployment to assess risk.
          </p>
        </div>
        <button
          type="button"
          onClick={openRegister}
          disabled={services.length === 0}
          className="btn-primary"
          title={services.length === 0 ? "Create a service first" : "Register new deployment"}
        >
          <Plus className="h-4 w-4" />
          Register Deployment
        </button>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError("")} />
      <Alert type="success" message={success} onDismiss={() => setSuccess("")} />

      {services.length === 0 && !loading && (
        <Alert
          type="info"
          message="Create at least one service on the Services page before registering deployments."
        />
      )}

      {/* Filters */}
      <div className="card-surface flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            className="input-dark pl-9"
            placeholder="Search by service, version, commit SHA..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            className="input-dark w-auto py-1.5 text-xs"
            value={envFilter}
            onChange={(e) => setEnvFilter(e.target.value)}
          >
            {ENV_FILTERS.map((env) => (
              <option key={env} value={env}>
                Env: {env}
              </option>
            ))}
          </select>
          <select
            className="input-dark w-auto py-1.5 text-xs"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
          >
            {RISK_FILTERS.map((risk) => (
              <option key={risk} value={risk}>
                Risk: {risk}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading deployments..." />
      ) : deployments.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="No deployments found"
          description={
            search || envFilter !== "All" || riskFilter !== "All"
              ? "No deployments match your active filters."
              : "Register a deployment to record before/after metrics and calculate release risk."
          }
          action={
            services.length > 0 ? (
              <button type="button" onClick={openRegister} className="btn-primary">
                <Plus className="h-4 w-4" />
                Register Deployment
              </button>
            ) : (
              <Link to="/services" className="btn-primary">
                Go to Services
              </Link>
            )
          }
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900/60 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Service / Version</th>
                  <th className="px-5 py-3 font-medium">Environment</th>
                  <th className="px-5 py-3 font-medium">Metrics</th>
                  <th className="px-5 py-3 font-medium">Latest Risk</th>
                  <th className="px-5 py-3 font-medium">Health</th>
                  <th className="px-5 py-3 font-medium">Deployed At</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {deployments.map((dep) => {
                  const hasBefore = Boolean(dep.metrics?.before);
                  const hasAfter = Boolean(dep.metrics?.after);
                  return (
                    <tr key={dep._id} className="transition hover:bg-slate-800/30">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/deployments/${dep._id}`}
                          className="font-semibold text-white hover:text-sky-300"
                        >
                          {dep.serviceName}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-slate-400">
                          <span>{dep.version}</span>
                          {dep.commitSha && (
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px]">
                              {dep.commitSha.slice(0, 8)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <EnvBadge environment={dep.environment} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5 text-xs">
                          <span className={`inline-flex items-center gap-1 ${hasBefore ? "text-emerald-400" : "text-slate-500"}`}>
                            {hasBefore ? <CheckCircle2 className="h-3.5 w-3.5" /> : <CircleDashed className="h-3.5 w-3.5" />}
                            Before
                          </span>
                          <span className={`inline-flex items-center gap-1 ${hasAfter ? "text-emerald-400" : "text-slate-500"}`}>
                            {hasAfter ? <CheckCircle2 className="h-3.5 w-3.5" /> : <CircleDashed className="h-3.5 w-3.5" />}
                            After
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <RiskBadge
                            level={dep.latestAssessment?.riskLevel || "Not Assessed"}
                            score={dep.latestAssessment?.riskScore}
                          />
                          {dep.outdated && <OutdatedBadge />}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <HealthText health={dep.health} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-400 whitespace-nowrap">
                        {formatDateTime(dep.deployedAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/deployments/${dep._id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20"
                          >
                            Assess
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(dep)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                            title="Delete unassessed deployment"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register New Deployment"
        subtitle="Environment is automatically inherited from the selected service."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Alert type="error" message={formError} onDismiss={() => setFormError("")} />
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Service *</label>
            <select
              required
              className="input-dark"
              value={form.serviceId}
              onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
            >
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>
                  {svc.name} ({svc.environment})
                </option>
              ))}
            </select>
            {selectedService && (
              <p className="mt-1.5 text-xs text-slate-400">
                Inherited environment:{" "}
                <span className="font-medium text-sky-300">{selectedService.environment}</span>
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Version *</label>
              <input
                type="text"
                required
                className="input-dark font-mono"
                placeholder="e.g., v2.5.1"
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Commit SHA</label>
              <input
                type="text"
                className="input-dark font-mono"
                placeholder="e.g., a1b2c3d"
                value={form.commitSha}
                onChange={(e) => setForm({ ...form, commitSha: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Deployed At</label>
            <input
              type="datetime-local"
              className="input-dark"
              value={form.deployedAt}
              onChange={(e) => setForm({ ...form, deployedAt: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Release Notes</label>
            <textarea
              rows={3}
              className="input-dark resize-none"
              placeholder="Summary of changes in this release..."
              value={form.releaseNotes}
              onChange={(e) => setForm({ ...form, releaseNotes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Registering..." : "Register & Enter Metrics"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DeploymentsPage;
