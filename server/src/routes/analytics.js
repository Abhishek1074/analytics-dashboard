import { Router } from "express";
import Order from "../models/Order.js";
import Customer from "../models/Customer.js";
import { config } from "../config.js";
import { amountStage, orderMatch, parseFilters, pickInterval, previousRange } from "./filters.js";

const router = Router();
const tz = config.timezone;

// small wrapper so every handler gets parsed filters and errors go to next()
const handler = (fn) => async (req, res, next) => {
  try {
    res.json(await fn(parseFilters(req.query), req.query));
  } catch (err) {
    next(err);
  }
};

const round = (n) => Math.round(n * 100) / 100;

async function kpis(f) {
  const [agg] = await Order.aggregate([
    { $match: orderMatch(f) },
    amountStage(f.category),
    {
      $group: {
        _id: null,
        revenue: { $sum: "$amount" },
        profit: { $sum: "$profit" },
        orders: { $sum: 1 },
        customers: { $addToSet: "$customer" },
      },
    },
    { $project: { _id: 0, revenue: 1, profit: 1, orders: 1, customers: { $size: "$customers" } } },
  ]);

  const custMatch = { signupDate: { $gte: f.from, $lte: f.to } };
  if (f.region) custMatch.region = f.region;
  const newCustomers = await Customer.countDocuments(custMatch);

  const r = agg ?? { revenue: 0, profit: 0, orders: 0, customers: 0 };
  return {
    revenue: round(r.revenue),
    profit: round(r.profit),
    orders: r.orders,
    avgOrderValue: r.orders ? round(r.revenue / r.orders) : 0,
    customers: r.customers,
    newCustomers,
  };
}

// KPI cards, with the previous period of the same length for % change
router.get(
  "/overview",
  handler(async (f) => {
    const prev = { ...f, ...previousRange(f) };
    const [current, previous] = await Promise.all([kpis(f), kpis(prev)]);

    const all = await Order.countDocuments(orderMatch(f, { validOnly: false }));
    const lost = await Order.countDocuments({
      ...orderMatch(f, { validOnly: false }),
      status: { $in: ["cancelled", "returned"] },
    });

    return {
      range: { from: f.from, to: f.to },
      current: { ...current, cancelRate: all ? round((lost / all) * 100) : 0 },
      previous,
    };
  })
);

const KEY_FORMAT = { day: "%Y-%m-%d", week: "%G-W%V", month: "%Y-%m" };

// yyyy-mm-dd of a date in the configured timezone
const localDay = (d) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

function isoWeekKey(day) {
  const d = new Date(`${day}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // monday = 0
  d.setUTCDate(d.getUTCDate() - dow + 3); // thursday of this week decides the year
  const year = d.getUTCFullYear();
  const week = 1 + Math.floor((d - Date.UTC(year, 0, 1)) / 604800000);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

const bucketKey = (day, unit) => (unit === "day" ? day : unit === "month" ? day.slice(0, 7) : isoWeekKey(day));

router.get(
  "/revenue-trend",
  handler(async (f, q) => {
    const unit = pickInterval(f.from, f.to, q.interval);
    const rows = await Order.aggregate([
      { $match: orderMatch(f) },
      amountStage(f.category),
      {
        $group: {
          _id: { $dateToString: { date: "$createdAt", format: KEY_FORMAT[unit], timezone: tz } },
          revenue: { $sum: "$amount" },
          profit: { $sum: "$profit" },
          orders: { $sum: 1 },
        },
      },
    ]);
    const byKey = new Map(rows.map((r) => [r._id, r]));

    // walk the range day by day so buckets with no orders still show up as 0
    const points = [];
    const seen = new Set();
    for (let t = f.from.getTime(); t <= f.to.getTime(); t += 86400000) {
      const day = localDay(new Date(t));
      const key = bucketKey(day, unit);
      if (seen.has(key)) continue;
      seen.add(key);
      const r = byKey.get(key);
      points.push({ key, date: day, revenue: round(r?.revenue ?? 0), profit: round(r?.profit ?? 0), orders: r?.orders ?? 0 });
    }

    return { interval: unit, points };
  })
);

router.get(
  "/categories",
  handler(async (f) => {
    const rows = await Order.aggregate([
      { $match: orderMatch(f) },
      { $unwind: "$items" },
      ...(f.category ? [{ $match: { "items.category": f.category } }] : []),
      {
        $group: {
          _id: "$items.category",
          revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
          units: { $sum: "$items.quantity" },
          orders: { $addToSet: "$_id" },
        },
      },
      { $project: { _id: 0, category: "$_id", revenue: 1, units: 1, orders: { $size: "$orders" } } },
      { $sort: { revenue: -1 } },
    ]);
    return { categories: rows };
  })
);

router.get(
  "/top-products",
  handler(async (f, q) => {
    const limit = Math.min(Number(q.limit) || 5, 20);
    const rows = await Order.aggregate([
      { $match: orderMatch(f) },
      { $unwind: "$items" },
      ...(f.category ? [{ $match: { "items.category": f.category } }] : []),
      {
        $group: {
          _id: "$items.product",
          name: { $first: "$items.name" },
          category: { $first: "$items.category" },
          units: { $sum: "$items.quantity" },
          revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: limit },
      { $project: { _id: 0, productId: "$_id", name: 1, category: 1, units: 1, revenue: 1 } },
    ]);
    return { products: rows };
  })
);

router.get(
  "/status",
  handler(async (f) => {
    const rows = await Order.aggregate([
      { $match: orderMatch(f, { validOnly: false }) },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $project: { _id: 0, status: "$_id", count: 1 } },
      { $sort: { count: -1 } },
    ]);
    return { statuses: rows };
  })
);

router.get(
  "/regions",
  handler(async (f) => {
    const rows = await Order.aggregate([
      { $match: orderMatch(f) },
      amountStage(f.category),
      { $group: { _id: "$region", revenue: { $sum: "$amount" }, orders: { $sum: 1 } } },
      { $project: { _id: 0, region: "$_id", revenue: 1, orders: 1 } },
      { $sort: { revenue: -1 } },
    ]);
    return { regions: rows };
  })
);

router.get(
  "/payments",
  handler(async (f) => {
    const rows = await Order.aggregate([
      { $match: orderMatch(f) },
      { $group: { _id: "$paymentMethod", count: { $sum: 1 } } },
      { $project: { _id: 0, method: "$_id", count: 1 } },
      { $sort: { count: -1 } },
    ]);
    return { payments: rows };
  })
);

router.get(
  "/hourly",
  handler(async (f) => {
    const rows = await Order.aggregate([
      { $match: orderMatch(f) },
      { $group: { _id: { $hour: { date: "$createdAt", timezone: tz } }, orders: { $sum: 1 } } },
    ]);
    const byHour = new Map(rows.map((r) => [r._id, r.orders]));
    return { hours: Array.from({ length: 24 }, (_, h) => ({ hour: h, orders: byHour.get(h) ?? 0 })) };
  })
);

router.get(
  "/top-customers",
  handler(async (f, q) => {
    const limit = Math.min(Number(q.limit) || 5, 20);
    const rows = await Order.aggregate([
      { $match: orderMatch(f) },
      amountStage(f.category),
      { $group: { _id: "$customer", spent: { $sum: "$amount" }, orders: { $sum: 1 }, lastOrder: { $max: "$createdAt" } } },
      { $sort: { spent: -1 } },
      { $limit: limit },
      { $lookup: { from: "customers", localField: "_id", foreignField: "_id", as: "customer" } },
      { $unwind: "$customer" },
      {
        $project: {
          _id: 0,
          customerId: "$_id",
          name: "$customer.name",
          city: "$customer.city",
          spent: 1,
          orders: 1,
          lastOrder: 1,
        },
      },
    ]);
    return { customers: rows };
  })
);

export default router;
