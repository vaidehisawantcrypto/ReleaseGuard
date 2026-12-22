import { useEffect, useState, useCallback } from "react";
import { Plus, Search, Pencil, Trash2, Server, Lock } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import Modal from "../components/Modal";
import { Spinner, Alert, EmptyState } from "../components/Feedback";
import { EnvBadge, HealthText, RiskBadge } from "../components/Badges";

const ENVIRONMENTS = ["Production", "Staging", "Development"];

const initialForm = {
  name: "",
  environment: "Production",
  ownerTeam: "",
  description: "",
  repositoryUrl: ""
};

const ServicesPage = () => {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [envFilter, setEnvFilter] = useState("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadServices = useCallback(async () => {
    setError("");
    try {
      const params = {};
      if (envFilter !== "All") params.environment = envFilter;
      if (search.trim()) params.search = search.trim();
      const { data } = await api.get("/services", { params });
      setServices(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load services."));
    } finally {
      setLoading(false);
    }
  }, [envFilter, search]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const openCreate = () => {
    setEditing(null);
    setForm(initialForm);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (svc) => {
    setEditing(svc);
    setForm({
      name: svc.name || "",
      environment: svc.environment || "Production",
      ownerTeam: svc.ownerTeam || "",
      description: svc.description || "",
      repositoryUrl: svc.repositoryUrl || ""
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/services/${editing._id}`, form);
        setSuccess(`Updated service "${form.name}".`);
      } else {
        await api.post("/services", form);
        setSuccess(`Created service "${form.name}".`);
      }
      setModalOpen(false);
      await loadServices();
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not save service."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (svc) => {
    if (!window.confirm(`Delete service "${svc.name}" (${svc.environment})? This cannot be undone.`)) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      await api.delete(`/services/${svc._id}`);
      setSuccess(`Deleted service "${svc.name}".`);
      await loadServices();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete service."));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Services</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage microservices tracked by ReleaseGuard. Service environment locks once deployments exist.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Service
        </button>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError("")} />
      <Alert type="success" message={success} onDismiss={() => setSuccess("")} />

      {/* Filters */}
      <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            className="input-dark pl-9"
            placeholder="Search services by name, team, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {["All", ...ENVIRONMENTS].map((env) => (
            <button
              key={env}
              type="button"
              onClick={() => setEnvFilter(env)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                envFilter === env
                  ? "bg-sky-500/15 text-sky-300 border border-sky-500/35"
                  : "bg-slate-800/60 text-slate-400 border border-slate-700/60 hover:text-slate-200"
              }`}
            >
              {env}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading services..." />
      ) : services.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No services found"
          description={
            search || envFilter !== "All"
              ? "Try adjusting your search or environment filter."
              : "Add your first service so you can register deployments and evaluate release risk."
          }
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" />
              Add Service
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((svc) => (
            <div key={svc._id} className="card-surface flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-semibold text-white">{svc.name}</h3>
                    <EnvBadge environment={svc.environment} />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{svc.ownerTeam || "Platform Engineering"}</p>
                </div>
                {svc.environmentLocked && (
                  <span
                    title="Environment is locked because deployments exist for this service."
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-[10px] font-medium text-slate-400"
                  >
                    <Lock className="h-3 w-3" />
                    Env Locked
                  </span>
                )}
              </div>

              <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-slate-400">
                {svc.description || "No description provided."}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-800/80 bg-[#080d1a]/60 p-3 text-xs">
                <div>
                  <span className="text-slate-500">Deployments</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-white">{svc.deploymentCount}</p>
                </div>
                <div>
                  <span className="text-slate-500">Latest Health</span>
                  <p className="mt-0.5">
                    <HealthText health={svc.latestHealth} />
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3.5">
                <div>
                  {svc.latestRiskLevel ? (
                    <RiskBadge level={svc.latestRiskLevel} score={svc.latestRiskScore} />
                  ) : (
                    <span className="text-xs text-slate-500">No assessment yet</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(svc)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-sky-300 cursor-pointer"
                    title="Edit service"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(svc)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                    title="Delete service"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Service" : "Register Service"}
        subtitle={
          editing?.environmentLocked
            ? "Environment is locked because deployments already reference this service."
            : "Each service name + environment combination must be unique."
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Alert type="error" message={formError} onDismiss={() => setFormError("")} />
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Service Name *</label>
            <input
              type="text"
              required
              minLength={2}
              className="input-dark"
              placeholder="e.g., payments-api"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Environment *</label>
              <select
                className="input-dark"
                value={form.environment}
                disabled={Boolean(editing?.environmentLocked)}
                onChange={(e) => setForm({ ...form, environment: e.target.value })}
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Owner Team</label>
              <input
                type="text"
                className="input-dark"
                placeholder="e.g., Checkout Core"
                value={form.ownerTeam}
                onChange={(e) => setForm({ ...form, ownerTeam: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Description</label>
            <textarea
              rows={3}
              className="input-dark resize-none"
              placeholder="Brief responsibility of this service..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Repository URL</label>
            <input
              type="url"
              className="input-dark"
              placeholder="https://github.com/org/repo"
              value={form.repositoryUrl}
              onChange={(e) => setForm({ ...form, repositoryUrl: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Saving..." : editing ? "Save Changes" : "Create Service"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ServicesPage;
