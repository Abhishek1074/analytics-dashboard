const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("en-IN");

export const formatCurrency = (v) => inr.format(v ?? 0);
export const formatNumber = (v) => num.format(v ?? 0);

// 1250000 -> ₹12.5L, 25000000 -> ₹2.5Cr (indian style short form for chart axes)
export function shortCurrency(v) {
  if (v >= 1e7) return `₹${+(v / 1e7).toFixed(1)}Cr`;
  if (v >= 1e5) return `₹${+(v / 1e5).toFixed(1)}L`;
  if (v >= 1e3) return `₹${+(v / 1e3).toFixed(1)}K`;
  return `₹${v}`;
}

export function percentChange(current, previous) {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

export const capitalize = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

export function bucketLabel(point, interval) {
  const d = new Date(`${point.date}T00:00:00`);
  if (interval === "month") return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  if (interval === "week") return `Wk of ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

const DAY = 86400000;

export function presetRange(preset) {
  const to = new Date();
  const days = { "7d": 7, "30d": 30, "90d": 90, "12m": 365 }[preset] ?? 30;
  const from = new Date(to.getTime() - (days - 1) * DAY);
  from.setHours(0, 0, 0, 0);
  return { from: from.toISOString(), to: to.toISOString() };
}
