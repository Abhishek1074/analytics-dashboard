import { formatCurrency, formatNumber, percentChange } from "../utils.js";

const KPIS = [
  { key: "revenue", label: "Revenue", format: formatCurrency },
  { key: "orders", label: "Orders", format: formatNumber },
  { key: "avgOrderValue", label: "Avg. order value", format: formatCurrency },
  { key: "profit", label: "Gross profit", format: formatCurrency },
  { key: "customers", label: "Active customers", format: formatNumber },
  { key: "newCustomers", label: "New signups", format: formatNumber },
];

export default function KpiCards({ data, loading }) {
  return (
    <div className={`kpis ${loading ? "is-loading" : ""}`}>
      {KPIS.map(({ key, label, format }) => {
        const value = data?.current[key];
        const change = data ? percentChange(data.current[key], data.previous[key]) : null;
        return (
          <div className="card kpi" key={key}>
            <span className="muted small">{label}</span>
            <strong>{value === undefined ? "--" : format(value)}</strong>
            {change !== null && (
              <span className={`delta ${change >= 0 ? "up" : "down"}`}>
                {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(1)}%
                <span className="muted"> vs prev.</span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
