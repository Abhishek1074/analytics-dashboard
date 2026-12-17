import { useMemo, useState } from "react";
import Filters from "./components/Filters.jsx";
import KpiCards from "./components/KpiCards.jsx";
import TopCustomers from "./components/TopCustomers.jsx";
import OrdersTable from "./components/OrdersTable.jsx";
import {
  CategoryChart,
  HourlyChart,
  PaymentChart,
  RegionChart,
  RevenueChart,
  StatusChart,
  TopProductsChart,
} from "./components/Charts.jsx";
import { buildQuery, useApi } from "./hooks/useApi.js";
import { presetRange } from "./utils.js";

export default function App() {
  const [filters, setFilters] = useState({ preset: "30d", category: "all", region: "all" });

  // recompute the dates only when the preset changes, otherwise every render would refetch
  const range = useMemo(() => presetRange(filters.preset), [filters.preset]);
  const params = { ...range, category: filters.category, region: filters.region };
  const q = buildQuery(params);

  const meta = useApi("/orders/meta");
  const overview = useApi(`/analytics/overview${q}`);
  const trend = useApi(`/analytics/revenue-trend${q}`);
  const categories = useApi(`/analytics/categories${q}`);
  const products = useApi(`/analytics/top-products${buildQuery({ ...params, limit: 7 })}`);
  const regions = useApi(`/analytics/regions${q}`);
  const status = useApi(`/analytics/status${q}`);
  const payments = useApi(`/analytics/payments${q}`);
  const hourly = useApi(`/analytics/hourly${q}`);
  const customers = useApi(`/analytics/top-customers${buildQuery({ ...params, limit: 6 })}`);

  return (
    <div className="layout">
      <header className="topbar">
        <div>
          <h1>Sales Analytics</h1>
          <p className="muted small">
            {new Date(range.from).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} –{" "}
            {new Date(range.to).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </p>
        </div>
        <Filters filters={filters} onChange={setFilters} meta={meta.data} />
      </header>

      {overview.error && <p className="error banner">Could not load data: {overview.error}. Is the server running?</p>}

      <KpiCards data={overview.data} loading={overview.loading} />

      <div className="grid">
        <RevenueChart {...trend} />
        <CategoryChart {...categories} />

        <TopProductsChart {...products} />
        <RegionChart {...regions} />
        <HourlyChart {...hourly} />

        <StatusChart {...status} />
        <PaymentChart {...payments} />
        <TopCustomers {...customers} />

        <OrdersTable
          range={range}
          region={filters.region}
          category={filters.category}
          statuses={meta.data?.statuses}
        />
      </div>
    </div>
  );
}
