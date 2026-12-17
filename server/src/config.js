import "dotenv/config";

export const config = {
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  mongoUri: process.env.MONGO_URI || "",
  timezone: process.env.TZ_NAME || "Asia/Kolkata",
  autoSeed: process.env.AUTO_SEED !== "false",
};
