// npm run seed  -> wipes the db and generates fresh sample data
import { connectDB, disconnectDB } from "../db.js";
import { seedDatabase } from "./seed.js";

await connectDB();
console.log("Seeding...");
const counts = await seedDatabase();
console.log("Done:", counts);
await disconnectDB();
