import { useEffect, useState } from "react";
import Card from "./Card.jsx";
import { buildQuery, useApi } from "../hooks/useApi.js";
import { capitalize, formatCurrency } from "../utils.js";

export default function OrdersTable({ range, region, category, statuses = [] }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // back to page 1 whenever a filter changes
  useEffect(() => setPage(1), [range, region, category, status, debounced]);

  const { data, loading, error } = useApi(
    `/orders${buildQuery({ ...range, region, category, status, search: debounced, page, limit: 8 })}`
  );

  return (
    <Card
      title="Recent orders"
      subtitle={data ? `${data.total.toLocaleString("en-IN")} orders` : ""}
      loading={loading}
      error={error}
      className="span-3"
      action={
        <div className="table-tools">
          <input placeholder="Search order #" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {capitalize(s)}
              </option>
            ))}
          </select>
        </div>
      }
    >
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Payment</th>
              <th>Status</th>
              <th className="right">Total</th>
            </tr>
          </thead>
          <tbody>
            {data?.orders.map((o) => (
              <tr key={o._id}>
                <td className="mono">{o.orderNumber}</td>
                <td>
                  {new Date(o.createdAt).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
                <td>
                  {o.customer?.name}
                  <div className="muted small">{o.customer?.city}</div>
                </td>
                <td title={o.items.map((i) => `${i.quantity} x ${i.name}`).join("\n")}>
                  {o.items[0]?.name}
                  {o.items.length > 1 && <span className="muted"> +{o.items.length - 1} more</span>}
                </td>
                <td className="upper small">{o.paymentMethod}</td>
                <td>
                  <span className={`pill s-${o.status}`}>{o.status}</span>
                </td>
                <td className="right strong">{formatCurrency(o.total)}</td>
              </tr>
            ))}
            {data && data.orders.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">
                  No orders match these filters
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {data && data.pages > 1 && (
        <div className="pager">
          <button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span className="muted small">
            Page {data.page} of {data.pages}
          </span>
          <button className="btn" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </Card>
  );
}
