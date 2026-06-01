const mongoose = require("mongoose");

// ── Owner / Auth ──────────────────────────────────────────────────────────
const ownerSchema = new mongoose.Schema({
  username:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  chefPin:      { type: String, required: true, default: "1234" },
  resetOtp:     { type: String },
  resetOtpExp:  { type: Date },
}, { timestamps: true });

// ── Menu Item ─────────────────────────────────────────────────────────────
const menuItemSchema = new mongoose.Schema({
  name:      { type: String, required: true },
  category:  { type: String, required: true, enum: ["Starters","Mains","Breads","Drinks","Desserts"] },
  price:     { type: Number, required: true },
  imageUrl:  { type: String, default: "" },
  desc:      { type: String, default: "" },
  available: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0 },
}, { timestamps: true });

// ── Order ─────────────────────────────────────────────────────────────────
const orderItemSchema = new mongoose.Schema({
  menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem" },
  name:  String,
  price: Number,
  qty:   Number,
  imageUrl: String,
}, { _id: false });

const orderSchema = new mongoose.Schema({
  tableNo:     { type: Number, required: true },
  phone:       { type: String, required: true },
  items:       [orderItemSchema],
  note:        { type: String, default: "" },
  status:      { type: String, enum: ["pending","cooking","ready","delivered","billed"], default: "pending" },
  orderedAt:   { type: Date, default: Date.now },
  cookingAt:   { type: Date },
  readyAt:     { type: Date },
  deliveredAt: { type: Date },
  billedAt:    { type: Date },
}, { timestamps: true });

// ── Table Session ─────────────────────────────────────────────────────────
const tableSessionSchema = new mongoose.Schema({
  tableNo:   { type: Number, required: true, unique: true },
  phone:     { type: String, default: "" },
  status:    { type: String, enum: ["open","billed"], default: "open" },
  openedAt:  { type: Date },
  billedAt:  { type: Date },
  orders:    [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],
}, { timestamps: true });

// ── Bill Log ──────────────────────────────────────────────────────────────
const billLogSchema = new mongoose.Schema({
  tableNo:    { type: Number, required: true },
  phone:      { type: String },
  orders:     { type: Array },          // snapshot at billing time
  subtotal:   { type: Number },
  gst:        { type: Number },
  grandTotal: { type: Number },
  billedAt:   { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = {
  Owner:        mongoose.model("Owner",        ownerSchema),
  MenuItem:     mongoose.model("MenuItem",     menuItemSchema),
  Order:        mongoose.model("Order",        orderSchema),
  TableSession: mongoose.model("TableSession", tableSessionSchema),
  BillLog:      mongoose.model("BillLog",      billLogSchema),
};
