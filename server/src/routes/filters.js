import { HttpError } from "../utils/httpError.js";

export const VALID_STATUSES = ["delivered", "shipped", "processing"]; // counted as revenue
const DAY = 86400000;

/**
 * Turns ?from=&to=&category=&region= into the date range + mongo match
 * used by every analytics endpoint. Defaults to the last 30 days.
 */
export function parseFilters(query) {
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from ? new Date(query.from) : new Date(to.getTime() - 30 * DAY);
  if (isNaN(from) || isNaN(to) || from > to) throw new HttpError(400, "Invalid date range");

  // make `to` inclusive of the whole day when only a date was passed
  if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) to.setTime(to.getTime() + DAY - 1);

  const category = query.category && query.category !== "all" ? query.category : null;
  const region = query.region && query.region !== "all" ? query.region : null;

  return { from, to, category, region };
}

export function orderMatch({ from, to, category, region }, { validOnly = true } = {}) {
  const match = { createdAt: { $gte: from, $lte: to } };
  if (validOnly) match.status = { $in: VALID_STATUSES };
  if (category) match["items.category"] = category;
  if (region) match.region = region;
  return match;
}

/**
 * Adds `amount` and `profit` to each order. With a category filter only the
 * items from that category are counted, so revenue isn't inflated by
 * other products in the same order.
 */
export function amountStage(category) {
  const items = category
    ? { $filter: { input: "$items", as: "i", cond: { $eq: ["$$i.category", category] } } }
    : "$items";

  return {
    $addFields: {
      amount: { $sum: { $map: { input: items, as: "i", in: { $multiply: ["$$i.price", "$$i.quantity"] } } } },
      profit: {
        $sum: {
          $map: {
            input: items,
            as: "i",
            in: { $multiply: [{ $subtract: ["$$i.price", "$$i.cost"] }, "$$i.quantity"] },
          },
        },
      },
    },
  };
}

export function previousRange({ from, to }) {
  const span = to.getTime() - from.getTime();
  return { from: new Date(from.getTime() - span - 1), to: new Date(from.getTime() - 1) };
}

export function pickInterval(from, to, requested) {
  if (["day", "week", "month"].includes(requested)) return requested;
  const days = (to - from) / DAY;
  if (days <= 45) return "day";
  if (days <= 180) return "week";
  return "month";
}
