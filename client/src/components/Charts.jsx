import { useState } from "react";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { PALETTE } from "../chartSetup.js";
import { bucketLabel, capitalize, formatCurrency, formatNumber, shortCurrency } from "../utils.js";
import Card from "./Card.jsx";

const currencyTooltip = { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y ?? ctx.parsed)}` } };

export function RevenueChart({ data, loading, error }) {
  const [metric, setMetric] = useState("revenue");
  const points = data?.points ?? [];

  const chartData = {
    labels: points.map((p) => bucketLabel(p, data.interval)),
    datasets: [
      {
        type: "line",
        label: metric === "revenue" ? "Revenue" : "Gross profit",
        data: points.map((p) => p[metric]),
        borderColor: PALETTE[0],
        backgroundColor: "rgba(79, 70, 229, 0.08)",
        fill: true,
        tension: 0.35,
        pointRadius: points.length > 40 ? 0 : 3,
        yAxisID: "y",
      },
      {
        type: "bar",
        label: "Orders",
        data: points.map((p) => p.orders),
        backgroundColor: "rgba(14, 165, 233, 0.25)",
        borderRadius: 4,
        yAxisID: "y1",
      },
    ],
  };

  const options = {
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { position: "top", align: "end" },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            ctx.dataset.yAxisID === "y"
              ? ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`
              : ` Orders: ${formatNumber(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxTicksLimit: 12 } },
      y: { beginAtZero: true, ticks: { callback: shortCurrency } },
      y1: { beginAtZero: true, position: "right", grid: { display: false } },
    },
  };

  return (
    <Card
      title="Revenue over time"
      subtitle={data ? `Grouped by ${data.interval}` : ""}
      loading={loading}
      error={error}
      className="span-2"
      action={
        <div className="segmented sm">
          {["revenue", "profit"].map((m) => (
            <button key={m} className={metric === m ? "active" : ""} onClick={() => setMetric(m)}>
              {capitalize(m)}
            </button>
          ))}
        </div>
      }
    >
      <div className="chart tall">{data && <Bar data={chartData} options={options} />}</div>
    </Card>
  );
}

function DoughnutCard({ title, subtitle, labels, values, colors = PALETTE, loading, error, money }) {
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <Card title={title} subtitle={subtitle} loading={loading} error={error}>
      <div className="chart">
        <Doughnut
          data={{ labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: "#fff" }] }}
          options={{
            cutout: "62%",
            plugins: {
              legend: { position: "right" },
              tooltip: {
                callbacks: {
                  label: (ctx) =>
                    ` ${ctx.label}: ${money ? formatCurrency(ctx.parsed) : formatNumber(ctx.parsed)} (${((ctx.parsed / total) * 100).toFixed(1)}%)`,
                },
              },
            },
          }}
        />
      </div>
    </Card>
  );
}

export function CategoryChart({ data, loading, error }) {
  const rows = data?.categories ?? [];
  return (
    <DoughnutCard
      title="Sales by category"
      subtitle="Share of revenue"
      labels={rows.map((r) => r.category)}
      values={rows.map((r) => r.revenue)}
      loading={loading}
      error={error}
      money
    />
  );
}

const STATUS_COLORS = {
  delivered: "#10b981",
  shipped: "#0ea5e9",
  processing: "#f59e0b",
  cancelled: "#ef4444",
  returned: "#8b5cf6",
};

export function StatusChart({ data, loading, error }) {
  const rows = data?.statuses ?? [];
  return (
    <DoughnutCard
      title="Order status"
      subtitle="Including cancelled and returned"
      labels={rows.map((r) => capitalize(r.status))}
      values={rows.map((r) => r.count)}
      colors={rows.map((r) => STATUS_COLORS[r.status])}
      loading={loading}
      error={error}
    />
  );
}

export function PaymentChart({ data, loading, error }) {
  const rows = data?.payments ?? [];
  const names = { upi: "UPI", card: "Card", cod: "Cash on delivery", netbanking: "Net banking" };
  return (
    <DoughnutCard
      title="Payment methods"
      subtitle="Number of orders"
      labels={rows.map((r) => names[r.method] ?? r.method)}
      values={rows.map((r) => r.count)}
      loading={loading}
      error={error}
    />
  );
}

export function TopProductsChart({ data, loading, error }) {
  const rows = data?.products ?? [];
  return (
    <Card title="Top products" subtitle="By revenue" loading={loading} error={error}>
      <div className="chart">
        <Bar
          data={{
            labels: rows.map((r) => r.name),
            datasets: [{ label: "Revenue", data: rows.map((r) => r.revenue), backgroundColor: PALETTE[0], borderRadius: 4 }],
          }}
          options={{
            indexAxis: "y",
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => ` ${formatCurrency(ctx.parsed.x)} · ${formatNumber(rows[ctx.dataIndex].units)} units`,
                },
              },
            },
            scales: { x: { ticks: { callback: shortCurrency } }, y: { grid: { display: false } } },
          }}
        />
      </div>
    </Card>
  );
}

export function RegionChart({ data, loading, error }) {
  const rows = data?.regions ?? [];
  return (
    <Card title="Revenue by region" loading={loading} error={error}>
      <div className="chart">
        <Bar
          data={{
            labels: rows.map((r) => r.region),
            datasets: [{ label: "Revenue", data: rows.map((r) => r.revenue), backgroundColor: PALETTE.slice(0, rows.length), borderRadius: 6 }],
          }}
          options={{
            plugins: { legend: { display: false }, tooltip: currencyTooltip },
            scales: { y: { ticks: { callback: shortCurrency } }, x: { grid: { display: false } } },
          }}
        />
      </div>
    </Card>
  );
}

export function HourlyChart({ data, loading, error }) {
  const rows = data?.hours ?? [];
  const max = Math.max(...rows.map((r) => r.orders), 1);
  return (
    <Card title="Orders by hour of day" subtitle="When customers shop (IST)" loading={loading} error={error}>
      <div className="chart">
        <Bar
          data={{
            labels: rows.map((r) => `${String(r.hour).padStart(2, "0")}:00`),
            datasets: [
              {
                label: "Orders",
                data: rows.map((r) => r.orders),
                // darker bars for busier hours
                backgroundColor: rows.map((r) => `rgba(79, 70, 229, ${0.2 + (r.orders / max) * 0.8})`),
                borderRadius: 3,
              },
            ],
          }}
          options={{
            plugins: { legend: { display: false } },
            scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } }, y: { beginAtZero: true } },
          }}
        />
      </div>
    </Card>
  );
}
