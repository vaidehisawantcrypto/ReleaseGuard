import { AlertTriangle, CheckCircle2, Info, Loader2 } from "lucide-react";

export const Spinner = ({ label = "Loading..." }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-400">
    <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
    <span className="text-sm">{label}</span>
  </div>
);

export const Alert = ({ type = "error", message, onDismiss }) => {
  if (!message) return null;
  const styles = {
    error: "border-rose-500/35 bg-rose-500/10 text-rose-200",
    success: "border-emerald-500/35 bg-emerald-500/10 text-emerald-200",
    warning: "border-amber-500/35 bg-amber-500/10 text-amber-200",
    info: "border-sky-500/35 bg-sky-500/10 text-sky-200"
  };
  const Icon = type === "success" ? CheckCircle2 : type === "info" ? Info : AlertTriangle;

  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${styles[type]}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="text-xs opacity-75 hover:opacity-100 cursor-pointer">
          Dismiss
        </button>
      )}
    </div>
  );
};

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="card-surface flex flex-col items-center justify-center px-6 py-14 text-center">
    {Icon && (
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700/60 bg-slate-800/60 text-sky-400">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h3 className="text-base font-semibold text-white">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-slate-400">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);
