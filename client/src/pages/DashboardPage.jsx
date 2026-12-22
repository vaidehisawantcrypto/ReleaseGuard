import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Server,
  Rocket,
  AlertTriangle,
  Activity,
  RefreshCw,
  ArrowRight,
  Clock,
  ShieldAlert
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid
} from "recharts";
import api, { getErrorMessage } from "../services/api";
import { Spinner, Alert, EmptyState } from "../components/Feedback";
import { RiskBadge, EnvBadge, HealthText, OutdatedBadge } from "../components/Badges";
import { formatRelativeTime } from "../utils/format";

const StatCard = ({ label, value, sub, icon: Icon, accent = "sky" }) => {
  const accentMap = {
    sky: "bg-sky-500/12 text-sky-400 border-sky-500/20",
    rose: "bg-rose-500/12 text-rose-400 border-rose-500/20",
    amber: "bg-amber-500/12 text-amber-400 border-amber-500/20",
    emerald: "bg-emerald-500/12 text-emerald-400 border-emerald-500/20",
    violet: "bg-violet-500/12 text-violet-400 border-violet-500/20"
  };
  return (
    <div className="card-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-white">{value}</p>
          {sub && <p className="mt-1.5 text-xs text-slate-400">{sub}</p>}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${accentMap[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
};

const CustomChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs shadow-xl">
      {label && <p className="font-medium text-white">{item.payload?.label || label}</p>}
      <p className="mt-0.5 text-slate-300">
        {item.name}: <span className="font-mono font-semibold text-white">{item.value}</span>
      </p>
      {item.payload?.riskLevel && (
        <p className="mt-0.5 text-slate-400">Category: {item.payload.riskLevel}</p>
      )}
    </div>
  );
};

const DashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setError("");
    try {
      const res = await api.get("/dashboard");
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load dashboard data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <Spinner label="Loading live telemetry from MongoDB..." />;

  const summary = data?.summary || {};
  const distribution = (data?.riskDistribution || []).filter((item) => item.value > 0);
  const riskTrend = data?.riskTrend || [];
  const activeAlerts = data?.activeAlerts || [];
  const recentDeployments = data?.recentDeployments || [];
  const serviceBreakdown = data?.serviceBreakdown || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Release Health Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time deployment statistics, risk distribution, and regression alerts backed by MongoDB.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={loadDashboard} className="btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <Link to="/deployments" className="btn-primary">
            <Rocket className="h-4 w-4" />
            Register Deployment
          </Link>
        </div>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError("")} />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Services"
          value={summary.totalServices ?? 0}
          sub="Active monitored services"
          icon={Server}
          accent="sky"
        />
        <StatCard
          label="Deployments"
          value={summary.totalDeployments ?? 0}
          sub={`${summary.assessedDeployments ?? 0} assessed · ${summary.notAssessedDeployments ?? 0} pending`}
          icon={Rocket}
          accent="emerald"
        />
        <StatCard
          label="High Risk"
          value={summary.highRiskDeployments ?? 0}
          sub={`${summary.mediumRiskDeployments ?? 0} medium · ${summary.lowRiskDeployments ?? 0} low`}
          icon={AlertTriangle}
          accent="rose"
        />
        <StatCard
          label="Avg Risk Score"
          value={summary.averageRiskScore !== null && summary.averageRiskScore !== undefined ? summary.averageRiskScore : "—"}
          sub="Across evaluated latest runs"
          icon={Activity}
          accent="amber"
        />
        <StatCard
          label="Outdated"
          value={summary.outdatedCount ?? 0}
          sub={`${summary.totalAssessments ?? 0} total assessments logged`}
          icon={Clock}
          accent="violet"
        />
      </div>

      {/* Empty onboarding banner if no data yet */}
      {summary.totalServices === 0 && (
        <EmptyState
          icon={Server}
          title="No services monitored yet"
          description="Create your first service, register a deployment, enter before/after telemetry, and run the risk engine to populate this dashboard with real data."
          action={
            <Link to="/services" className="btn-primary">
              Add Your First Service
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      )}

      {summary.totalDeployments > 0 && (
        <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Risk Distribution Donut */}
            <div className="card-surface p-5 xl:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">Risk Distribution</h2>
                  <p className="text-xs text-slate-400">Latest assessment status per deployment</p>
                </div>
              </div>
              {distribution.length === 0 ? (
                <div className="flex h-60 items-center justify-center text-sm text-slate-500">
                  No deployments assessed yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={distribution}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={3}
                          stroke="#0b1222"
                          strokeWidth={2}
                        >
                          {distribution.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2.5">
                    {(data?.riskDistribution || []).map((item) => (
                      <div key={item.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                          <span className="text-slate-300">{item.name}</span>
                        </div>
                        <span className="font-mono font-semibold text-white">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Risk Score Trend */}
            <div className="card-surface p-5 xl:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">Risk Score Trend</h2>
                  <p className="text-xs text-slate-400">Chronological risk scores across recent evaluations (0–100)</p>
                </div>
                <Link to="/assessments" className="text-xs font-medium text-sky-400 hover:text-sky-300">
                  Full history →
                </Link>
              </div>
              {riskTrend.length === 0 ? (
                <div className="flex h-56 items-center justify-center text-sm text-slate-500">
                  Run an evaluation with complete before/after metrics to view trends.
                </div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={riskTrend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="riskTrendGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis
                        dataKey="shortLabel"
                        stroke="#64748b"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        stroke="#64748b"
                        fontSize={11}
                        tickLine={false}
                      />
                      <Tooltip content={<CustomChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="riskScore"
                        name="Risk Score"
                        stroke="#38bdf8"
                        strokeWidth={2.5}
                        fill="url(#riskTrendGrad)"
                        dot={{ r: 4, fill: "#38bdf8", stroke: "#080d1a", strokeWidth: 2 }}
                        activeDot={{ r: 6 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Active Risk Alerts */}
          {activeAlerts.length > 0 && (
            <div className="card-surface p-5">
              <div className="mb-3 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-rose-400" />
                <h2 className="text-base font-semibold text-white">Active Risk Alerts</h2>
                <span className="rounded-full bg-rose-500/15 px-2 py-0.5 font-mono text-xs text-rose-300">
                  {activeAlerts.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {activeAlerts.map((dep) => (
                  <Link
                    key={dep._id}
                    to={`/deployments/${dep._id}`}
                    className="group rounded-xl border border-slate-800 bg-[#080d1a]/70 p-4 transition hover:border-slate-700 hover:bg-slate-900/70"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white group-hover:text-sky-300">
                            {dep.serviceName}
                          </span>
                          <span className="font-mono text-xs text-slate-400">{dep.version}</span>
                          <EnvBadge environment={dep.environment} />
                        </div>
                        <p className="mt-1.5 text-xs text-slate-400">
                          {dep.latestAssessment?.recommendation}
                        </p>
                      </div>
                      <RiskBadge
                        level={dep.latestAssessment?.riskLevel}
                        score={dep.latestAssessment?.riskScore}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Recent Deployments Table */}
          <div className="card-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-white">Recent Deployments</h2>
                <p className="text-xs text-slate-400">Latest release activity and health posture</p>
              </div>
              <Link to="/deployments" className="text-xs font-medium text-sky-400 hover:text-sky-300">
                View all →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-900/60 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">Service</th>
                    <th className="px-5 py-3 font-medium">Version</th>
                    <th className="px-5 py-3 font-medium">Environment</th>
                    <th className="px-5 py-3 font-medium">Risk</th>
                    <th className="px-5 py-3 font-medium">Health</th>
                    <th className="px-5 py-3 font-medium">Deployed</th>
                    <th className="px-5 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {recentDeployments.map((dep) => (
                    <tr key={dep._id} className="transition hover:bg-slate-800/30">
                      <td className="px-5 py-3.5 font-medium text-white">{dep.serviceName}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-300">{dep.version}</td>
                      <td className="px-5 py-3.5">
                        <EnvBadge environment={dep.environment} />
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
                      <td className="px-5 py-3.5 text-xs text-slate-400">
                        {formatRelativeTime(dep.deployedAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          to={`/deployments/${dep._id}`}
                          className="text-xs font-medium text-sky-400 hover:text-sky-300"
                        >
                          Inspect →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Service Health Grid */}
          {serviceBreakdown.length > 0 && (
            <div className="card-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">Service Health Overview</h2>
                  <p className="text-xs text-slate-400">Derived from each service&apos;s latest assessed release</p>
                </div>
                <Link to="/services" className="text-xs font-medium text-sky-400 hover:text-sky-300">
                  Manage services →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {serviceBreakdown.map((svc) => (
                  <div
                    key={svc._id}
                    className="rounded-xl border border-slate-800 bg-[#080d1a]/60 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-white">{svc.name}</p>
                        <p className="text-xs text-slate-400">{svc.ownerTeam || "Platform Engineering"}</p>
                      </div>
                      <EnvBadge environment={svc.environment} />
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                      <span className="text-slate-400">
                        {svc.deploymentCount} {svc.deploymentCount === 1 ? "release" : "releases"}
                        {svc.latestVersion ? ` · ${svc.latestVersion}` : ""}
                      </span>
                      <HealthText health={svc.latestHealth} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default DashboardPage;
