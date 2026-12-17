import mongoose from "mongoose";

export const ORDER_STATUSES = ["delivered", "shipped", "processing", "cancelled", "returned"];

// category + price are copied into each item so reports don't need a $lookup
const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: String,
    category: String,
    quantity: { type: Number, min: 1 },
    price: Number,
    cost: Number,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
  items: [itemSchema],
  total: { type: Number, required: true },
  status: { type: String, enum: ORDER_STATUSES, required: true },
  paymentMethod: { type: String, enum: ["upi", "card", "cod", "netbanking"] },
  region: String,
  channel: { type: String, enum: ["web", "mobile"] },
  createdAt: { type: Date, required: true },
});

orderSchema.index({ createdAt: 1, status: 1 });
orderSchema.index({ "items.category": 1, createdAt: 1 });

export default mongoose.model("Order", orderSchema);
