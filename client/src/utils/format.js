export const formatDateTime = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};

export const formatRelativeTime = (value) => {
  if (!value) return "—";
  const diffMs = Date.now() - new Date(value).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDateTime(value);
};

export const formatNumber = (value, decimals = 2, suffix = "") => {
  if (value === null || value === undefined || value === "" || Number.isNaN(Number(value))) {
    return "—";
  }
  const num = Number(value);
  return `${Number.isInteger(num) ? num : Number(num.toFixed(decimals))}${suffix}`;
};

export const formatDelta = (value, suffix = "", decimals = 2) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  const num = Number(value);
  const sign = num > 0 ? "+" : "";
  const formatted = Number.isInteger(num) ? num : Number(num.toFixed(decimals));
  return `${sign}${formatted}${suffix}`;
};

export const RISK_STYLES = {
  Low: {
    badge: "bg-emerald-500/12 text-emerald-300 border border-emerald-500/30",
    dot: "bg-emerald-400",
    text: "text-emerald-400",
    bar: "bg-emerald-500"
  },
  Medium: {
    badge: "bg-amber-500/12 text-amber-300 border border-amber-500/30",
    dot: "bg-amber-400",
    text: "text-amber-400",
    bar: "bg-amber-500"
  },
  High: {
    badge: "bg-rose-500/12 text-rose-300 border border-rose-500/30",
    dot: "bg-rose-400",
    text: "text-rose-400",
    bar: "bg-rose-500"
  },
  "Insufficient Data": {
    badge: "bg-slate-500/15 text-slate-300 border border-slate-500/30",
    dot: "bg-slate-400",
    text: "text-slate-400",
    bar: "bg-slate-500"
  },
  "Not Assessed": {
    badge: "bg-slate-700/30 text-slate-400 border border-slate-600/30",
    dot: "bg-slate-500",
    text: "text-slate-400",
    bar: "bg-slate-600"
  }
};

export const HEALTH_STYLES = {
  Healthy: "text-emerald-400",
  Investigate: "text-amber-400",
  "High Risk": "text-rose-400",
  "Insufficient Data": "text-slate-400",
  "Not assessed": "text-slate-500"
};

export const ENV_STYLES = {
  Production: "bg-rose-500/10 text-rose-300 border border-rose-500/25",
  Staging: "bg-amber-500/10 text-amber-300 border border-amber-500/25",
  Development: "bg-sky-500/10 text-sky-300 border border-sky-500/25"
};
