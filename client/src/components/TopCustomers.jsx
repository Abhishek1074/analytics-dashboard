import Card from "./Card.jsx";
import { formatCurrency } from "../utils.js";

export default function TopCustomers({ data, loading, error }) {
  const rows = data?.customers ?? [];
  return (
    <Card title="Top customers" subtitle="Highest spend in this period" loading={loading} error={error}>
      <table className="table">
        <thead>
          <tr>
            <th>Customer</th>
            <th className="right">Orders</th>
            <th className="right">Spent</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.customerId}>
              <td>
                <div>{c.name}</div>
                <div className="muted small">{c.city}</div>
              </td>
              <td className="right">{c.orders}</td>
              <td className="right strong">{formatCurrency(c.spent)}</td>
            </tr>
          ))}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={3} className="muted">
                No data
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </Card>
  );
}
