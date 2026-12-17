import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config.js";
import { connectDB, disconnectDB } from "./db.js";
import Order from "./models/Order.js";
import { seedDatabase } from "./seed/seed.js";
import analyticsRoutes from "./routes/analytics.js";
import orderRoutes from "./routes/orders.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/analytics", analyticsRoutes);
app.use("/api/orders", orderRoutes);

app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? "Internal server error" : err.message });
});

await connectDB();

if (config.autoSeed && (await Order.estimatedDocumentCount()) === 0) {
  console.log("Empty database, generating sample data (one time)...");
  console.log("Seeded:", await seedDatabase());
}

const server = app.listen(config.port, () => console.log(`Server listening on http://localhost:${config.port}`));

const shutdown = async () => {
  server.close();
  await disconnectDB();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
