import { fakerEN_IN as faker } from "@faker-js/faker";
import Customer from "../models/Customer.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";

faker.seed(42);

const CITIES = {
  North: ["Delhi", "Lucknow", "Jaipur", "Chandigarh", "Noida"],
  South: ["Bengaluru", "Chennai", "Hyderabad", "Kochi", "Coimbatore"],
  West: ["Mumbai", "Pune", "Ahmedabad", "Surat", "Indore"],
  East: ["Kolkata", "Bhubaneswar", "Patna", "Guwahati", "Ranchi"],
};
const REGION_WEIGHTS = [
  { value: "North", weight: 30 },
  { value: "South", weight: 28 },
  { value: "West", weight: 32 },
  { value: "East", weight: 10 },
];

const CATALOG = {
  Electronics: [["Wireless Earbuds", 2499], ["Smart Watch", 4999], ["Bluetooth Speaker", 1899], ["Power Bank 20000mAh", 1499], ["Mechanical Keyboard", 3299], ["Wireless Mouse", 799], ["USB-C Hub", 1299], ["Noise Cancelling Headphones", 7999], ["Webcam 1080p", 2199], ["Phone Tripod", 599]],
  Fashion: [["Cotton T-Shirt", 499], ["Denim Jacket", 2199], ["Running Shoes", 2999], ["Leather Wallet", 899], ["Sunglasses", 1199], ["Kurta Set", 1599], ["Sneakers", 2499], ["Backpack", 1399], ["Hoodie", 1299], ["Analog Watch", 1799]],
  Home: [["Ceramic Mug Set", 699], ["Bedsheet Double", 1199], ["LED Desk Lamp", 999], ["Wall Clock", 849], ["Scented Candles", 549], ["Cushion Covers", 649], ["Storage Boxes", 899], ["Indoor Plant Pot", 449]],
  Beauty: [["Face Serum", 799], ["Sunscreen SPF 50", 449], ["Hair Dryer", 1599], ["Perfume", 1899], ["Lip Balm Pack", 299], ["Beard Trimmer", 1499], ["Face Wash", 249]],
  Books: [["Atomic Habits", 399], ["Clean Code", 899], ["The Psychology of Money", 349], ["Rich Dad Poor Dad", 299], ["Ikigai", 299], ["Deep Work", 449]],
  Sports: [["Yoga Mat", 799], ["Dumbbell Set", 2499], ["Cricket Bat", 1999], ["Football", 699], ["Skipping Rope", 249], ["Resistance Bands", 599], ["Gym Gloves", 399]],
};
const CATEGORY_WEIGHTS = { Electronics: 26, Fashion: 30, Home: 14, Beauty: 13, Books: 8, Sports: 9 };

const STATUS_WEIGHTS = [
  { value: "delivered", weight: 78 },
  { value: "shipped", weight: 6 },
  { value: "processing", weight: 3 },
  { value: "cancelled", weight: 8 },
  { value: "returned", weight: 5 },
];
const PAYMENT_WEIGHTS = [
  { value: "upi", weight: 48 },
  { value: "card", weight: 24 },
  { value: "cod", weight: 20 },
  { value: "netbanking", weight: 8 },
];
// orders per hour of day (IST), peaks around lunch and late evening
const HOUR_WEIGHTS = [2, 1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 6, 6, 7, 8, 9, 11, 12, 9, 5].map((weight, value) => ({ value, weight }));

const DAY = 86400000;

function dailyOrderCount(date, dayIndex, totalDays) {
  const growth = 14 + (dayIndex / totalDays) * 16; // business is growing over the year
  const weekend = [0, 6].includes(date.getDay()) ? 1.25 : 1;
  const m = date.getMonth();
  const festive = m === 9 || m === 10 ? 1.6 : m === 11 ? 1.3 : 1; // oct-nov sale season
  return Math.max(1, Math.round(growth * weekend * festive * faker.number.float({ min: 0.75, max: 1.25 })));
}

export async function seedDatabase({ days = 365 } = {}) {
  await Promise.all([Customer.deleteMany({}), Product.deleteMany({}), Order.deleteMany({})]);

  // products
  let skuNo = 1000;
  const productDocs = Object.entries(CATALOG).flatMap(([category, items]) =>
    items.map(([name, price]) => ({
      name,
      category,
      price,
      cost: Math.round(price * faker.number.float({ min: 0.45, max: 0.7 })),
      sku: `SKU-${skuNo++}`,
    }))
  );
  const products = await Product.insertMany(productDocs);
  const byCategory = Object.groupBy(products, (p) => p.category);
  const categoryWeights = Object.entries(CATEGORY_WEIGHTS).map(([value, weight]) => ({ value, weight }));
  // a few products in each category sell much more than the rest
  const popularity = new Map(products.map((p) => [String(p._id), faker.number.float({ min: 0.3, max: 3 })]));

  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date(end.getTime() - days * DAY);

  // customers: some existed before the window, the rest sign up during it
  const customerDocs = [];
  const emails = new Set();
  const totalCustomers = 1400;
  for (let i = 0; i < totalCustomers; i++) {
    const region = faker.helpers.weightedArrayElement(REGION_WEIGHTS);
    const name = faker.person.fullName();
    let email = faker.internet.email({ firstName: name.split(" ")[0], lastName: name.split(" ")[1] }).toLowerCase();
    while (emails.has(email)) email = `${faker.string.alphanumeric(4)}.${email}`;
    emails.add(email);

    const signupDate =
      i < 300
        ? faker.date.between({ from: new Date(start.getTime() - 180 * DAY), to: start })
        : faker.date.between({ from: start, to: end });

    customerDocs.push({ name, email, region, city: faker.helpers.arrayElement(CITIES[region]), signupDate });
  }
  const customers = (await Customer.insertMany(customerDocs)).sort((a, b) => a.signupDate - b.signupDate);

  // orders, day by day
  const orders = [];
  let orderNo = 100001;
  for (let d = 0; d < days; d++) {
    const date = new Date(start.getTime() + (d + 1) * DAY);
    const eligible = customers.filter((c) => c.signupDate <= date);
    if (!eligible.length) continue;

    const count = dailyOrderCount(date, d, days);
    for (let n = 0; n < count; n++) {
      // returning customers place more orders: bias towards older accounts
      const customer = eligible[Math.floor(Math.pow(faker.number.float(), 1.3) * eligible.length)];
      const itemCount = faker.helpers.weightedArrayElement([
        { value: 1, weight: 60 },
        { value: 2, weight: 25 },
        { value: 3, weight: 10 },
        { value: 4, weight: 5 },
      ]);

      const items = [];
      for (let k = 0; k < itemCount; k++) {
        const category = faker.helpers.weightedArrayElement(categoryWeights);
        const product = faker.helpers.weightedArrayElement(
          byCategory[category].map((p) => ({ value: p, weight: popularity.get(String(p._id)) }))
        );
        if (items.some((i) => String(i.product) === String(product._id))) continue;
        items.push({
          product: product._id,
          name: product.name,
          category,
          quantity: product.price < 600 ? faker.number.int({ min: 1, max: 3 }) : 1,
          price: product.price,
          cost: product.cost,
        });
      }

      const createdAt = new Date(date);
      // build the timestamp in IST (+05:30) regardless of the server timezone
      createdAt.setUTCHours(0, 0, 0, 0);
      const minutes = faker.helpers.weightedArrayElement(HOUR_WEIGHTS) * 60 + faker.number.int({ min: 0, max: 59 });
      createdAt.setTime(createdAt.getTime() + (minutes - 330) * 60000);
      if (createdAt > new Date()) continue;

      const ageDays = (Date.now() - createdAt) / DAY;
      let status = faker.helpers.weightedArrayElement(STATUS_WEIGHTS);
      if (ageDays < 2 && status === "delivered") status = "processing";
      else if (ageDays < 5 && status === "delivered") status = "shipped";
      else if (ageDays > 10 && (status === "shipped" || status === "processing")) status = "delivered";

      orders.push({
        orderNumber: `ORD-${orderNo++}`,
        customer: customer._id,
        items,
        total: items.reduce((s, i) => s + i.price * i.quantity, 0),
        status,
        paymentMethod: faker.helpers.weightedArrayElement(PAYMENT_WEIGHTS),
        region: customer.region,
        channel: faker.helpers.weightedArrayElement([
          { value: "mobile", weight: 64 },
          { value: "web", weight: 36 },
        ]),
        createdAt,
      });
    }
  }

  for (let i = 0; i < orders.length; i += 2000) {
    await Order.insertMany(orders.slice(i, i + 2000), { ordered: false });
  }

  return { products: products.length, customers: customers.length, orders: orders.length };
}
