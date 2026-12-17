import { capitalize } from "../utils.js";

const PRESETS = [
  ["7d", "7D"],
  ["30d", "30D"],
  ["90d", "90D"],
  ["12m", "12M"],
];

export default function Filters({ filters, onChange, meta }) {
  const set = (patch) => onChange({ ...filters, ...patch });

  return (
    <div className="filters">
      <div className="segmented" role="group" aria-label="Date range">
        {PRESETS.map(([value, label]) => (
          <button key={value} className={filters.preset === value ? "active" : ""} onClick={() => set({ preset: value })}>
            {label}
          </button>
        ))}
      </div>

      <select value={filters.category} onChange={(e) => set({ category: e.target.value })} aria-label="Category">
        <option value="all">All categories</option>
        {meta?.categories.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>

      <select value={filters.region} onChange={(e) => set({ region: e.target.value })} aria-label="Region">
        <option value="all">All regions</option>
        {meta?.regions.map((r) => (
          <option key={r} value={r}>
            {capitalize(r)}
          </option>
        ))}
      </select>
    </div>
  );
}
