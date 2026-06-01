require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");

const { Owner, MenuItem, Order, TableSession, BillLog } = require("./models");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT = process.env.JWT_SECRET || "fallback_secret_change_me";

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || "*", credentials: true }));
app.use(express.json());

// ── DB ────────────────────────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✅ MongoDB connected");
    seedMenu();
  })
  .catch((err) => console.error("❌ MongoDB error:", err));

// ── Auth Middleware ───────────────────────────────────────────────────────
function authOwner(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "No token" });
  try {
    req.owner = jwt.verify(token, JWT);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────
function tax(n) {
  return Math.round(n * 0.05);
}

async function ensureSession(tableNo) {
  let s = await TableSession.findOne({ tableNo });
  if (!s) {
    s = await TableSession.create({ tableNo });
  }
  return s;
}

// ── SEED default menu if empty ────────────────────────────────────────────
async function seedMenu() {
  const count = await MenuItem.countDocuments();
  if (count > 0) return;
  const items = [
    {
      name: "Paneer Tikka",
      category: "Starters",
      price: 220,
      desc: "Smoky marinated cottage cheese",
      imageUrl:
        "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=400&q=80",
    },
    {
      name: "Veg Spring Rolls",
      category: "Starters",
      price: 160,
      desc: "Crispy golden rolls",
      imageUrl:
        "https://images.unsplash.com/photo-1606335543042-57c525922933?w=400&q=80",
    },
    {
      name: "Chicken Wings",
      category: "Starters",
      price: 280,
      desc: "Spicy glazed wings",
      imageUrl:
        "https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=400&q=80",
    },
    {
      name: "Butter Chicken",
      category: "Mains",
      price: 320,
      desc: "Rich creamy tomato gravy",
      imageUrl:
        "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=400&q=80",
    },
    {
      name: "Dal Makhani",
      category: "Mains",
      price: 240,
      desc: "Slow-cooked black lentils",
      imageUrl:
        "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400&q=80",
    },
    {
      name: "Paneer Butter Masala",
      category: "Mains",
      price: 280,
      desc: "Cottage cheese in velvety gravy",
      imageUrl:
        "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400&q=80",
    },
    {
      name: "Biryani (Veg)",
      category: "Mains",
      price: 260,
      desc: "Fragrant basmati rice",
      imageUrl:
        "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=400&q=80",
    },
    {
      name: "Biryani (Chicken)",
      category: "Mains",
      price: 340,
      desc: "Slow-dum cooked biryani",
      imageUrl:
        "https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=400&q=80",
    },
    {
      name: "Butter Naan",
      category: "Breads",
      price: 40,
      desc: "Soft leavened bread",
      imageUrl:
        "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&q=80",
    },
    {
      name: "Garlic Naan",
      category: "Breads",
      price: 60,
      desc: "Herb buttered naan",
      imageUrl:
        "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&q=80",
    },
    {
      name: "Tandoori Roti",
      category: "Breads",
      price: 30,
      desc: "Whole wheat flatbread",
      imageUrl:
        "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&q=80",
    },
    {
      name: "Mango Lassi",
      category: "Drinks",
      price: 120,
      desc: "Thick sweet yogurt drink",
      imageUrl:
        "https://images.unsplash.com/photo-1553361371-9b22f78e8b1d?w=400&q=80",
    },
    {
      name: "Masala Chai",
      category: "Drinks",
      price: 60,
      desc: "Spiced Indian tea",
      imageUrl:
        "https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400&q=80",
    },
    {
      name: "Cold Coffee",
      category: "Drinks",
      price: 140,
      desc: "Iced blended coffee",
      imageUrl:
        "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=400&q=80",
    },
    {
      name: "Gulab Jamun",
      category: "Desserts",
      price: 100,
      desc: "Soft milk solids in syrup",
      imageUrl:
        "https://images.unsplash.com/photo-1601303516534-bf4622f8f3a8?w=400&q=80",
    },
    {
      name: "Kulfi",
      category: "Desserts",
      price: 120,
      desc: "Traditional Indian ice cream",
      imageUrl:
        "https://images.unsplash.com/photo-1488900128323-21503983a07e?w=400&q=80",
    },
  ];
  await MenuItem.insertMany(items);
  console.log("✅ Menu seeded");
}

// ══════════════════════════════════════════════════════════════════════════
// AUTH ROUTES
// ══════════════════════════════════════════════════════════════════════════

// Check if owner exists (first run)
app.get("/api/auth/exists", async (req, res) => {
  const exists = (await Owner.countDocuments()) > 0;
  res.json({ exists });
});

// Register (only allowed once / if no owner exists)
app.post("/api/auth/register", async (req, res) => {
  try {
    const count = await Owner.countDocuments();
    if (count > 0)
      return res
        .status(403)
        .json({ error: "Owner already exists. Contact support." });
    const { username, password, chefPin } = req.body;
    if (!username || !password || !chefPin)
      return res
        .status(400)
        .json({ error: "username, password and chefPin required" });
    if (password.length < 6)
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    if (!/^\d{4}$/.test(chefPin))
      return res
        .status(400)
        .json({ error: "Chef PIN must be exactly 4 digits" });
    const passwordHash = await bcrypt.hash(password, 10);
    const owner = await Owner.create({ username, passwordHash, chefPin });
    const token = jwt.sign({ id: owner._id, username: owner.username }, JWT, {
      expiresIn: "30d",
    });
    res.json({ token, username: owner.username, chefPin: owner.chefPin });
  } catch (e) {
    if (e.code === 11000)
      return res.status(400).json({ error: "Username already taken" });
    res.status(500).json({ error: e.message });
  }
});

// Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const owner = await Owner.findOne({ username: username?.toLowerCase() });
    if (!owner)
      return res.status(401).json({ error: "Invalid username or password" });
    const ok = await bcrypt.compare(password, owner.passwordHash);
    if (!ok)
      return res.status(401).json({ error: "Invalid username or password" });
    const token = jwt.sign({ id: owner._id, username: owner.username }, JWT, {
      expiresIn: "30d",
    });
    res.json({ token, username: owner.username, chefPin: owner.chefPin });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get owner settings (chefPin etc.)
app.get("/api/auth/me", authOwner, async (req, res) => {
  const owner = await Owner.findById(req.owner.id).select(
    "-passwordHash -resetOtp -resetOtpExp",
  );
  res.json(owner);
});

// Update chef PIN
app.put("/api/auth/chef-pin", authOwner, async (req, res) => {
  const { chefPin } = req.body;
  if (!/^\d{4}$/.test(chefPin))
    return res.status(400).json({ error: "PIN must be 4 digits" });
  await Owner.findByIdAndUpdate(req.owner.id, { chefPin });
  res.json({ ok: true });
});

// Change password
app.put("/api/auth/change-password", authOwner, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6)
      return res
        .status(400)
        .json({ error: "New password must be at least 6 characters" });
    const owner = await Owner.findById(req.owner.id);
    const ok = await bcrypt.compare(currentPassword, owner.passwordHash);
    if (!ok)
      return res.status(401).json({ error: "Current password incorrect" });
    owner.passwordHash = await bcrypt.hash(newPassword, 10);
    await owner.save();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Forgot password — generate OTP (sends to email if configured, else returns in dev)
app.post("/api/auth/forgot-password", async (req, res) => {
  try {
    const { username } = req.body;
    const owner = await Owner.findOne({ username: username?.toLowerCase() });
    if (!owner) return res.status(404).json({ error: "Username not found" });
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    owner.resetOtp = await bcrypt.hash(otp, 6);
    owner.resetOtpExp = new Date(Date.now() + 15 * 60 * 1000); // 15 min
    await owner.save();
    // Try email if configured
    if (process.env.SMTP_USER) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT),
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
        await transporter.sendMail({
          from: `Meghana's Kitchen <${process.env.SMTP_USER}>`,
          to: process.env.SMTP_USER,
          subject: "Password Reset OTP",
          text: `Your OTP is: ${otp}\nValid for 15 minutes.`,
        });
        return res.json({
          sent: true,
          message: "OTP sent to registered email",
        });
      } catch {}
    }
    // Dev mode: return OTP directly
    res.json({
      sent: true,
      otp,
      message: "DEV MODE: OTP returned directly (configure SMTP to email it)",
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Reset password with OTP
app.post("/api/auth/reset-password", async (req, res) => {
  try {
    const { username, otp, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6)
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    const owner = await Owner.findOne({ username: username?.toLowerCase() });
    if (!owner || !owner.resetOtp)
      return res.status(400).json({ error: "No reset request found" });
    if (new Date() > owner.resetOtpExp)
      return res.status(400).json({ error: "OTP expired" });
    const ok = await bcrypt.compare(otp, owner.resetOtp);
    if (!ok) return res.status(400).json({ error: "Invalid OTP" });
    owner.passwordHash = await bcrypt.hash(newPassword, 10);
    owner.resetOtp = undefined;
    owner.resetOtpExp = undefined;
    await owner.save();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════
// MENU ROUTES
// ══════════════════════════════════════════════════════════════════════════
app.get("/api/menu", async (req, res) => {
  const items = await MenuItem.find().sort({
    category: 1,
    sortOrder: 1,
    createdAt: 1,
  });
  res.json(items);
});

app.post("/api/menu", authOwner, async (req, res) => {
  try {
    const item = await MenuItem.create(req.body);
    res.json(item);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.put("/api/menu/:id", authOwner, async (req, res) => {
  const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
  });
  res.json(item);
});

app.delete("/api/menu/:id", authOwner, async (req, res) => {
  await MenuItem.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════
// TABLE ROUTES
// ══════════════════════════════════════════════════════════════════════════
app.get("/api/tables", async (req, res) => {
  const sessions = await TableSession.find().populate({
    path: "orders",
    options: { sort: { orderedAt: -1 } },
  });
  res.json(sessions);
});

app.get("/api/tables/:tableNo", async (req, res) => {
  const s = await TableSession.findOne({
    tableNo: req.params.tableNo,
  }).populate("orders");
  res.json(s);
});

// Check if phone is already active on another table
app.get("/api/tables/check-phone/:phone", async (req, res) => {
  const phone = req.params.phone;
  const session = await TableSession.findOne({ phone, status: "open" });
  res.json({ occupied: !!session, tableNo: session?.tableNo });
});

// Open / continue table session
app.post("/api/tables/:tableNo/open", async (req, res) => {
  const { phone } = req.body;
  const tableNo = Number(req.params.tableNo);
  // Check phone not used elsewhere
  const conflict = await TableSession.findOne({
    phone,
    status: "open",
    tableNo: { $ne: tableNo },
  });
  if (conflict)
    return res
      .status(400)
      .json({ error: `Phone already active on Table ${conflict.tableNo}` });
  let s = await TableSession.findOne({ tableNo });
  if (!s)
    s = await TableSession.create({
      tableNo,
      phone,
      status: "open",
      openedAt: new Date(),
    });
  else if (s.status === "billed") {
    // reset for new session
    s.phone = phone;
    s.status = "open";
    s.openedAt = new Date();
    s.orders = [];
    s.billedAt = null;
    await s.save();
  } else {
    s.phone = phone;
    await s.save();
  }
  res.json(s);
});

// Clear table (after billing)
app.post("/api/tables/:tableNo/clear", authOwner, async (req, res) => {
  const tableNo = Number(req.params.tableNo);
  await TableSession.findOneAndUpdate(
    { tableNo },
    {
      phone: "",
      status: "open",
      openedAt: null,
      billedAt: null,
      orders: [],
    },
  );
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════
// ORDER ROUTES
// ══════════════════════════════════════════════════════════════════════════
app.get("/api/orders", async (req, res) => {
  const { status, tableNo } = req.query;
  const filter = {};
  if (status) filter.status = { $in: status.split(",") };
  if (tableNo) filter.tableNo = Number(tableNo);
  const orders = await Order.find(filter).sort({ orderedAt: -1 }).limit(200);
  res.json(orders);
});

app.post("/api/orders", async (req, res) => {
  try {
    const { tableNo, phone, items, note } = req.body;
    if (!tableNo || !phone || !items?.length)
      return res.status(400).json({ error: "tableNo, phone, items required" });
    const order = await Order.create({
      tableNo,
      phone,
      items,
      note,
      orderedAt: new Date(),
    });
    // Add to table session
    await TableSession.findOneAndUpdate(
      { tableNo },
      { $push: { orders: order._id } },
    );
    res.json(order);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.put("/api/orders/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    const update = { status };
    if (status === "cooking") update.cookingAt = new Date();
    if (status === "ready") update.readyAt = new Date();
    if (status === "delivered") update.deliveredAt = new Date();
    if (status === "billed") update.billedAt = new Date();
    const order = await Order.findByIdAndUpdate(req.params.id, update, {
      new: true,
    });
    res.json(order);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════
// BILLING
// ══════════════════════════════════════════════════════════════════════════
app.post("/api/tables/:tableNo/bill", authOwner, async (req, res) => {
  try {
    const tableNo = Number(req.params.tableNo);
    const session = await TableSession.findOne({ tableNo }).populate("orders");
    if (!session) return res.status(404).json({ error: "Table not found" });

    const now = new Date();
    // Mark all orders billed
    const orderIds = session.orders.map((o) => o._id);
    await Order.updateMany(
      { _id: { $in: orderIds } },
      {
        status: "billed",
        billedAt: now,
        $set: { deliveredAt: now }, // set deliveredAt if not already set
      },
    );

    // Compute totals
    // const allItems = {};
    // session.orders.forEach(o => {
    //   if (["billed","delivered","ready","cooking","pending"].includes(o.status)) {
    //     o.items.forEach(i => {
    //       if (allItems[i.name]) allItems[i.name].qty += i.qty;
    //       else allItems[i.name] = { ...i };
    //     });
    //   }
    // });
    // const itemsArr = Object.values(allItems);
    // const subtotal = itemsArr.reduce((s,i) => s + i.price * i.qty, 0);
    // const gst      = tax(subtotal);
    // const grand    = subtotal + gst;
    const allItems = {};

    session.orders.forEach((o) => {
      o.items.forEach((i) => {
        const name = i.name;
        const price = Number(i.price || 0);
        const qty = Number(i.qty || 0);

        if (allItems[name]) {
          allItems[name].qty += qty;
        } else {
          allItems[name] = {
            name,
            price,
            qty,
            imageUrl: i.imageUrl || "",
          };
        }
      });
    });

    const itemsArr = Object.values(allItems);
    const subtotal = itemsArr.reduce(
      (s, i) => s + Number(i.price) * Number(i.qty),
      0,
    );
    const gst = tax(subtotal);
    const grand = subtotal + gst;

    // Save bill log (snapshot)
    const log = await BillLog.create({
      tableNo,
      phone: session.phone,
      orders: session.orders.map((o) => ({
        id: o._id,
        items: o.items,
        note: o.note,
        orderedAt: o.orderedAt,
        cookingAt: o.cookingAt,
        readyAt: o.readyAt,
        deliveredAt: o.deliveredAt || now,
        billedAt: now,
      })),
      subtotal,
      gst,
      grandTotal: grand,
      billedAt: now,
    });

    session.status = "billed";
    session.billedAt = now;
    await session.save();

    res.json({ log, subtotal, gst, grandTotal: grand, items: itemsArr });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════
// BILL LOG
// ══════════════════════════════════════════════════════════════════════════
app.get("/api/logs", authOwner, async (req, res) => {
  const { date } = req.query; // YYYY-MM-DD
  let filter = {};
  if (date) {
    const [year, month, day] = date.split("-").map(Number);
    const start = new Date(year, month - 1, day, 0, 0, 0, 0);
    const end = new Date(year, month - 1, day + 1, 0, 0, 0, 0);
    end.setMilliseconds(end.getMilliseconds() - 1);
    filter.billedAt = { $gte: start, $lte: end };
  }
  const logs = await BillLog.find(filter).sort({ billedAt: -1 }).limit(500);
  res.json(logs);
});

app.get("/api/logs/dates", authOwner, async (req, res) => {
  const logs = await BillLog.find({}, { billedAt: 1 }).sort({ billedAt: -1 });
  const dates = [
    ...new Set(
      logs.map((l) => {
        const d = new Date(l.billedAt);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
      }),
    ),
  ];
  res.json(dates);
});

// Stats
app.get("/api/stats/today", authOwner, async (req, res) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const logs = await BillLog.find({ billedAt: { $gte: start, $lte: end } });
  const revenue = logs.reduce((s, l) => s + l.grandTotal, 0);
  const activeOrders = await Order.countDocuments({
    status: { $in: ["pending", "cooking", "ready"] },
  });
  res.json({
    revenue,
    billedTables: logs.length,
    activeOrders,
    totalBills: await BillLog.countDocuments(),
  });
});

// ══════════════════════════════════════════════════════════════════════════
// ORDER TRACKING (public — no auth required)
// ══════════════════════════════════════════════════════════════════════════
app.get("/api/track/:phone", async (req, res) => {
  try {
    const phone = req.params.phone.replace(/\s/g, "");
    if (!/^[6-9]\d{9}$/.test(phone))
      return res.status(400).json({ error: "Invalid phone number" });

    // Active orders (not yet billed)
    const activeOrders = await Order.find({
      phone,
      status: { $in: ["pending", "cooking", "ready", "delivered"] },
    }).sort({ orderedAt: -1 });

    // Billed history (from BillLog for complete records)
    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const billedHistory = await BillLog.find({
      phone,
      billedAt: { $gte: weekAgo },
    })
      .sort({ billedAt: -1 })
      .limit(20);

    res.json({ activeOrders, billedHistory });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Health ────────────────────────────────────────────────────────────────
app.get("/api/health", (_, res) => res.json({ ok: true, time: new Date() }));

app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
