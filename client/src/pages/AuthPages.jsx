import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Activity, BarChart3, Lock, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../services/api";
import { Alert } from "../components/Feedback";

const AuthShell = ({ title, subtitle, children, footer }) => (
  <div className="grid min-h-screen grid-cols-1 bg-[#080d1a] lg:grid-cols-12">
    {/* Brand showcase panel */}
    <div className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-800/80 bg-gradient-to-br from-[#0b1329] via-[#091022] to-[#060b16] p-12 lg:col-span-6 lg:flex">
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />
      <div className="pointer-events-none absolute right-0 bottom-0 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />

      <div className="relative flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 shadow-lg shadow-sky-900/40">
          <ShieldCheck className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">ReleaseGuard</h1>
          <p className="text-xs text-slate-400">Deployment Risk Detection & Release Health Monitor</p>
        </div>
      </div>

      <div className="relative max-w-lg">
        <h2 className="text-3xl font-bold leading-tight text-white">
          Catch release regressions before they impact production SLOs.
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-slate-400">
          Compare pre- and post-deployment telemetry using an independent, transparent risk engine.
          Track every assessment in an immutable audit trail without risking automated rollbacks.
        </p>

        <div className="mt-8 space-y-4">
          {[
            { icon: Activity, title: "Before / After Telemetry", text: "Track error rate, latency, CPU utilization, and success rate deltas." },
            { icon: BarChart3, title: "Deterministic Risk Engine", text: "Transparent 0–100 scoring with Low, Medium, High, and Insufficient Data states." },
            { icon: Lock, title: "Immutable Audit History", text: "Every reassessment preserves metric snapshots and rule thresholds." }
          ].map(({ icon: Icon, title: t, text }) => (
            <div key={t} className="flex items-start gap-3.5 rounded-xl border border-slate-800/80 bg-slate-900/40 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/12 text-sky-400">
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{t}</p>
                <p className="mt-0.5 text-xs text-slate-400">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="relative text-xs text-slate-500">
        ReleaseGuard · Advisory Deployment Intelligence · MongoDB Persistence
      </p>
    </div>

    {/* Form panel */}
    <div className="flex items-center justify-center p-6 sm:p-10 lg:col-span-6">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-blue-600">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold text-white">ReleaseGuard</span>
        </div>

        <div className="card-surface p-7 shadow-2xl">
          <h2 className="text-2xl font-bold text-white">{title}</h2>
          <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
          <div className="mt-6">{children}</div>
          <div className="mt-6 border-t border-slate-800 pt-5 text-center text-sm text-slate-400">
            {footer}
          </div>
        </div>
      </div>
    </div>
  </div>
);

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to sign in. Please check your credentials."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to monitor your services and deployment risk assessments."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link to="/register" className="font-medium text-sky-400 hover:text-sky-300">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Alert type="error" message={error} onDismiss={() => setError("")} />
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">Email address</label>
          <input
            type="email"
            required
            className="input-dark"
            placeholder="engineer@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
          <input
            type="password"
            required
            className="input-dark"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
          {submitting ? "Signing in..." : "Sign in"}
          {!submitting && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </AuthShell>
  );
};

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate("/");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create account"
      subtitle="Set up your ReleaseGuard workspace to start monitoring deployments."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-sky-400 hover:text-sky-300">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Alert type="error" message={error} onDismiss={() => setError("")} />
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">Full name</label>
          <input
            type="text"
            required
            minLength={2}
            className="input-dark"
            placeholder="Alex Morgan"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">Email address</label>
          <input
            type="email"
            required
            className="input-dark"
            placeholder="engineer@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
          <input
            type="password"
            required
            minLength={8}
            className="input-dark"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
          {submitting ? "Creating account..." : "Create workspace"}
          {!submitting && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </AuthShell>
  );
};
