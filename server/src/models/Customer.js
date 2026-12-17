import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    city: String,
    region: { type: String, index: true },
    signupDate: { type: Date, required: true, index: true },
  },
  { timestamps: true }
);

export default mongoose.model("Customer", customerSchema);
