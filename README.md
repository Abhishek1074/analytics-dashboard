# Sales Analytics Dashboard

Full stack analytics dashboard for an e-commerce store. Orders, customers and products live in MongoDB, the Express API does all the number crunching with aggregation pipelines, and the React frontend shows it with Chart.js.

**Stack:** React (Vite), Chart.js (react-chartjs-2), Node.js, Express, MongoDB (Mongoose)

## Features

- KPI cards - revenue, orders, avg order value, gross profit, active customers, new signups, each compared with the previous period of the same length
- Revenue / profit trend with order count on a second axis. Grouping switches automatically: daily for short ranges, weekly up to ~6 months, monthly after that
- Sales by category, top products, revenue by region
- Order status split, payment methods, orders by hour of day
- Top customers (uses `$lookup` to join customer details)
- Paginated orders table with status filter and order number search
- Filters for date range (7D / 30D / 90D / 12M), category and region - every chart and table updates together
- Indian number formatting (₹12.5L, ₹1.2Cr) and IST based grouping

## Sample data

On first start, if the database is empty, the server generates a year of realistic sample data (~10k orders, 1.4k customers, 48 products across 6 categories). The data has some patterns built in so the charts actually show something:

- steady month on month growth
- more orders on weekends
- Oct-Nov festive sale spike
- evening peak in orders by hour
- some products selling a lot more than others

Run `npm run seed` in `server/` any time to wipe and regenerate it.

## API

All analytics endpoints accept `from`, `to` (ISO dates), `category` and `region` query params. Default range is the last 30 days.

| Route | Returns |
|---|---|
| `GET /api/analytics/overview` | KPIs for the range + previous period |
| `GET /api/analytics/revenue-trend?interval=day\|week\|month` | revenue, profit, orders per bucket (empty buckets filled with 0) |
| `GET /api/analytics/categories` | revenue, units, orders per category |
| `GET /api/analytics/top-products?limit=5` | best selling products by revenue |
| `GET /api/analytics/regions` | revenue and orders per region |
| `GET /api/analytics/status` | order count per status |
| `GET /api/analytics/payments` | order count per payment method |
| `GET /api/analytics/hourly` | orders per hour of day |
| `GET /api/analytics/top-customers?limit=5` | highest spending customers |
| `GET /api/orders?page=&limit=&status=&search=` | paginated orders |
| `GET /api/orders/meta` | categories, regions, statuses for the filter dropdowns |

Some notes on the aggregation side:

- Cancelled and returned orders are excluded from revenue, but included in the status chart and cancel rate.
- When filtering by category, only items from that category are counted towards revenue (`$filter` + `$map` inside the pipeline), so a mixed order doesn't inflate the number.
- Item category, price and cost are stored on each order item so most reports don't need a `$lookup`.
- Time buckets use `$dateToString` with a timezone so days line up with IST instead of UTC.
- Indexes on `createdAt + status` and `items.category + createdAt` for the common filters.

## Running locally

Need Node 20+. MongoDB is optional - with `MONGO_URI` empty the server starts a local mongod (`mongodb-memory-server`) and stores data in `server/.mongo-data`. Paste a MongoDB Atlas connection string to use a hosted db instead.

```bash
# backend
cd server
cp .env.example .env
npm install
npm run dev        # :5000, first run downloads mongod + seeds data (takes a minute)

# frontend (another terminal)
cd client
npm install
npm run dev        # :5173
```

## Folder structure

```
server/src
  index.js            express app, auto seed on first run
  db.js               atlas or local mongodb
  models/             Order, Customer, Product
  routes/
    filters.js        query parsing + shared pipeline stages
    analytics.js      aggregation endpoints
    orders.js         orders list + filter metadata
  seed/               sample data generator
client/src
  App.jsx             layout + data fetching
  hooks/useApi.js     fetch hook (aborts stale requests)
  components/         KpiCards, Charts, OrdersTable, TopCustomers, Filters
  chartSetup.js       chart.js registration + theme
```

## TODO
- [ ] custom date range picker
- [ ] export table / charts as CSV
- [ ] cohort / retention chart
