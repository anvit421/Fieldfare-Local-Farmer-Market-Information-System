import { env } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import express from "express";
import multer from "multer";
import { randomUUID, webcrypto } from "node:crypto";

const app = express();
const port = 8787;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, done) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      const error = new Error("Only JPG, PNG, and WebP images are accepted.");
      error.status = 400;
      return done(error);
    }
    done(null, true);
  },
});

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

const q = (sql, ...values) => env.DB.prepare(sql).bind(...values);
const first = async (sql, ...values) => q(sql, ...values).first();
const all = async (sql, ...values) => (await q(sql, ...values).all()).results || [];
const run = async (sql, ...values) => q(sql, ...values).run();
const batch = async (statements) => env.DB.batch(statements);
const fail = (status, message) => Object.assign(new Error(message), { status });
const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const USER_SELECT = `SELECT u.user_id,u.name,u.phone_number,u.role,u.preferred_language,u.location,u.created_at,u.is_seeded,
  fp.village,fp.district,fp.state,fp.farm_location,fp.verification_status,fp.fruits_farmer_id
  FROM users u LEFT JOIN farmer_profiles fp ON fp.user_id=u.user_id`;

function mapUser(row) {
  if (!row) return null;
  const user = {
    id: row.user_id, name: row.name, phone: row.phone_number || "", role: row.role,
    preferredLanguage: row.preferred_language, location: row.role === "farmer" ? row.farm_location : row.location || "",
    createdAt: row.created_at, demoAccount: Boolean(row.is_seeded),
  };
  if (row.role === "farmer") Object.assign(user, {
    village: row.village, district: row.district, state: row.state,
    verificationStatus: row.verification_status, fruitsFarmerId: row.fruits_farmer_id || "",
  });
  return user;
}

function mapCrop(row) {
  if (!row) return null;
  return {
    id: row.crop_id, farmerId: row.farmer_id, cropName: row.crop_name, category: row.category,
    description: row.description || "", price: Number(row.price), unit: row.unit,
    quantity: Number(row.quantity_available), quantityUnit: row.quantity_unit,
    availability: row.availability_status, location: row.pickup_location, distanceKm: Number(row.distance_km),
    harvestNote: row.harvest_note || "", image: row.image_url || "", approvalStatus: row.approval_status,
    flagged: Boolean(row.flagged), flagReason: row.flag_reason || "", createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

function mapPlaceholder(row) {
  const farmerId = `market_${row.listing_id}`;
  return {
    id: row.listing_id, farmerId, cropName: row.crop_name, category: row.category,
    description: row.description || "", price: Number(row.price), unit: row.unit,
    quantity: Number(row.quantity_available), quantityUnit: row.quantity_unit,
    availability: row.availability_status, location: row.pickup_location, distanceKm: Number(row.distance_km),
    harvestNote: row.harvest_note || "", image: row.image_url, approvalStatus: "approved", flagged: false,
    flagReason: "", createdAt: row.created_at, updatedAt: row.created_at,
    farmer: { id: farmerId, name: row.seller_name, phone: row.seller_phone, location: row.seller_location,
      role: "farmer", preferredLanguage: "en", verificationStatus: "verified", placeholder: true },
  };
}

async function getUsers(role) {
  const sql = USER_SELECT + (role ? " WHERE u.role=? ORDER BY u.created_at DESC" : " ORDER BY u.created_at DESC");
  return (role ? await all(sql, role) : await all(sql)).map(mapUser);
}
async function getUser(id) { return mapUser(await first(USER_SELECT + " WHERE u.user_id=?", id)); }
async function getCrops(includeRemoved = false) {
  const where = includeRemoved ? "" : " WHERE approval_status<>'removed'";
  return (await all(`SELECT * FROM crops${where} ORDER BY created_at DESC`)).map(mapCrop);
}
async function getPlaceholders() {
  return (await all("SELECT * FROM placeholder_listings ORDER BY created_at DESC")).map(mapPlaceholder);
}
async function getMarketInfo() {
  const row = await first("SELECT region,radius_km,notice FROM market_settings WHERE setting_id=1");
  return row ? { region: row.region, radiusKm: Number(row.radius_km), notice: row.notice || "" }
    : { region: "Bengaluru Rural", radiusKm: 10, notice: "" };
}
async function getStats() {
  const row = await first(`SELECT
    (SELECT COUNT(*) FROM users WHERE role='farmer') farmers,
    (SELECT COUNT(*) FROM farmer_profiles WHERE verification_status='pending') pendingFarmers,
    (SELECT COUNT(*) FROM farmer_profiles WHERE verification_status='verified') approvedFarmers,
    (SELECT COUNT(*) FROM crops WHERE approval_status<>'removed') listings,
    (SELECT COUNT(*) FROM crops WHERE approval_status='pending') pendingListings,
    (SELECT COUNT(*) FROM crops WHERE approval_status='approved') approvedListings,
    (SELECT COUNT(*) FROM crops WHERE approval_status='rejected') rejectedListings,
    (SELECT COUNT(*) FROM crops WHERE approval_status='flagged' OR flagged=1 OR price<=0) flaggedListings`);
  return Object.fromEntries(Object.entries(row || {}).map(([key, value]) => [key, Number(value)]));
}

app.get("/api/health", async (_req, res) => {
  await first("SELECT 1 AS connected");
  res.json({ status: "ok", database: "connected" });
});

app.get("/api/bootstrap", async (_req, res) => {
  const [users, crops, placeholders, marketInfo, stats] = await Promise.all([
    getUsers(), getCrops(true), getPlaceholders(), getMarketInfo(), getStats(),
  ]);
  res.json({ users, crops, placeholders, marketInfo, stats });
});

app.get("/api/users", async (req, res) => res.json({ users: await getUsers(req.query.role) }));
app.get("/api/users/farmers", async (_req, res) => res.json({ farmers: await getUsers("farmer") }));
app.get("/api/users/:id/crops", async (req, res) => {
  const farmer = await getUser(req.params.id);
  if (!farmer || farmer.role !== "farmer") return res.status(404).json({ error: "Farmer not found." });
  res.json({ crops: (await getCrops()).filter((crop) => crop.farmerId === req.params.id) });
});
app.get("/api/users/:id", async (req, res) => {
  const user = await getUser(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found." });
  res.json({ user });
});

async function saveUser(req, res) {
  const b = req.body;
  const id = req.params.id || b.id || `user_${randomUUID()}`;
  const existing = await first("SELECT user_id FROM users WHERE user_id=?", id);
  if (req.params.id && !existing) return res.status(404).json({ error: "User not found." });
  const now = new Date().toISOString();
  const fruitsFarmerId = String(b.fruitsFarmerId || "").replace(/\s+/g, "").toUpperCase() || null;
  const statements = [existing
    ? q("UPDATE users SET name=?,phone_number=?,preferred_language=?,location=? WHERE user_id=?", b.name.trim(), b.phone || null, b.preferredLanguage || "en", b.location || null, id)
    : q("INSERT INTO users(user_id,name,phone_number,role,preferred_language,location,created_at) VALUES(?,?,?,?,?,?,?)", id, b.name.trim(), b.phone || null, b.role, b.preferredLanguage || "en", b.location || null, now)];
  if (b.role === "farmer") {
    const profile = await first("SELECT farmer_id FROM farmer_profiles WHERE user_id=?", id);
    const farmerId = profile?.farmer_id || id;
    statements.push(profile
      ? q("UPDATE farmer_profiles SET village=?,district=?,state=?,farm_location=?,fruits_farmer_id=? WHERE farmer_id=?", b.village || "", b.district || "", b.state || "", b.location || "", fruitsFarmerId, farmerId)
      : q("INSERT INTO farmer_profiles(farmer_id,user_id,village,district,state,farm_location,verification_status,fruits_farmer_id) VALUES(?,?,?,?,?,?,?,?)", farmerId, id, b.village || "", b.district || "", b.state || "", b.location || "", b.verificationStatus || "pending", fruitsFarmerId));
  }
  await batch(statements);
  res.status(req.params.id ? 200 : 201).json({ user: await getUser(id) });
}
app.post("/api/users", (req, res) => saveUser(req, res));
app.put("/api/users/:id", (req, res) => saveUser(req, res));

app.get("/api/farmers", async (_req, res) => res.json({ farmers: await getUsers("farmer") }));
app.get("/api/farmers/:id/crops", async (req, res) => {
  const farmer = await getUser(req.params.id);
  if (!farmer || farmer.role !== "farmer") return res.status(404).json({ error: "Farmer not found." });
  res.json({ crops: (await getCrops()).filter((crop) => crop.farmerId === req.params.id) });
});
app.get("/api/farmers/:id", async (req, res) => {
  const farmer = await getUser(req.params.id);
  if (!farmer || farmer.role !== "farmer") return res.status(404).json({ error: "Farmer not found." });
  res.json({ user: farmer });
});
app.put("/api/farmers/:id", (req, res) => saveUser(req, res));

function buildFilter(req) {
  const where = [], values = [];
  if (req.query.includeAll !== "1") where.push("c.approval_status='approved'", "fp.verification_status='verified'");
  else where.push("c.approval_status<>'removed'");
  if (req.query.q) { where.push("(c.crop_name LIKE ? OR c.description LIKE ?)"); values.push(`%${String(req.query.q).trim()}%`, `%${String(req.query.q).trim()}%`); }
  if (req.query.category && req.query.category !== "all") { where.push("c.category=?"); values.push(req.query.category); }
  if (req.query.location && req.query.location !== "all") { where.push("(c.pickup_location LIKE ? OR fp.village LIKE ? OR fp.district LIKE ?)"); const loc = `%${String(req.query.location).trim()}%`; values.push(loc, loc, loc); }
  if (req.query.maxPrice && Number.isFinite(Number(req.query.maxPrice))) { where.push("c.price<=?"); values.push(Number(req.query.maxPrice)); }
  if (req.query.minPrice && Number.isFinite(Number(req.query.minPrice))) { where.push("c.price>=?"); values.push(Number(req.query.minPrice)); }
  if (req.query.availableOnly === "1") where.push("c.availability_status='available'", "c.quantity_available>0");
  if (req.query.distance && Number.isFinite(Number(req.query.distance))) { where.push("c.distance_km<=?"); values.push(Number(req.query.distance)); }
  return { where: where.join(" AND "), values, order: req.query.sort === "price-desc" ? "c.price DESC" : req.query.sort === "price-asc" ? "c.price ASC" : "c.created_at DESC" };
}
function placeholderMatches(c, query) {
  const qText = String(query.q || "").trim().toLowerCase();
  if (qText && !(`${c.cropName} ${c.description}`.toLowerCase().includes(qText))) return false;
  if (query.category && query.category !== "all" && c.category !== query.category) return false;
  if (query.location && query.location !== "all" && !c.location.toLowerCase().includes(String(query.location).trim().toLowerCase())) return false;
  if (query.maxPrice && Number.isFinite(Number(query.maxPrice)) && c.price > Number(query.maxPrice)) return false;
  if (query.minPrice && Number.isFinite(Number(query.minPrice)) && c.price < Number(query.minPrice)) return false;
  if (query.availableOnly === "1" && (c.availability !== "available" || c.quantity <= 0)) return false;
  if (query.distance && Number.isFinite(Number(query.distance)) && c.distanceKm > Number(query.distance)) return false;
  return true;
}
async function listCrops(req, res) {
  const filter = buildFilter(req);
  const real = (await all(`SELECT c.* FROM crops c JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id WHERE ${filter.where} ORDER BY ${filter.order}`, ...filter.values)).map(mapCrop);
  const placeholders = req.query.includeAll === "1" ? [] : (await getPlaceholders()).filter((crop) => placeholderMatches(crop, req.query));
  const crops = [...real, ...placeholders].sort((a, b) => req.query.sort === "price-asc" ? a.price - b.price : req.query.sort === "price-desc" ? b.price - a.price : String(b.createdAt).localeCompare(String(a.createdAt)));
  res.json({ crops });
}
app.get("/api/crops/search", listCrops);
app.get("/api/crops/filter", listCrops);
app.get("/api/crops", listCrops);
app.get("/api/crops/:id", async (req, res) => {
  const row = await first("SELECT * FROM crops WHERE crop_id=? AND approval_status<>'removed'", req.params.id);
  if (row) {
    const crop = mapCrop(row); crop.farmer = await getUser(crop.farmerId);
    return res.json({ crop });
  }
  const placeholder = await first("SELECT * FROM placeholder_listings WHERE listing_id=?", req.params.id);
  if (placeholder) return res.json({ crop: mapPlaceholder(placeholder) });
  res.status(404).json({ error: "Crop listing not found." });
});
async function saveCrop(req, res) {
  const b = req.body;
  const id = req.params.id || b.id || `crop_${randomUUID()}`;
  const now = new Date().toISOString();
  const values = [b.farmerId, b.cropName.trim(), b.category, b.description || "", Number(b.price), b.unit || "kg", Number(b.quantity), b.quantityUnit || b.unit || "kg", b.availability || "available", b.image || "", b.location.trim(), Number(b.distanceKm || 0), b.harvestNote || "", req.params.id ? "pending" : (b.approvalStatus || "pending"), b.flagReason || null, b.flagged ? 1 : 0, now];
  if (req.params.id) {
    const result = await run(`UPDATE crops SET farmer_id=?,crop_name=?,category=?,description=?,price=?,unit=?,quantity_available=?,quantity_unit=?,availability_status=?,image_url=?,pickup_location=?,distance_km=?,harvest_note=?,approval_status=?,flag_reason=?,flagged=?,updated_at=? WHERE crop_id=?`, ...values, id);
    if (!result.meta.changes) return res.status(404).json({ error: "Crop listing not found." });
  } else {
    await run(`INSERT INTO crops(farmer_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,distance_km,harvest_note,approval_status,flag_reason,flagged,updated_at,crop_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, ...values.slice(0, 16), now, id);
  }
  res.status(req.params.id ? 200 : 201).json({ crop: mapCrop(await first("SELECT * FROM crops WHERE crop_id=?", id)) });
}
app.post("/api/crops", (req, res) => saveCrop(req, res));
app.put("/api/crops/:id", (req, res) => saveCrop(req, res));
app.delete("/api/crops/:id", async (req, res) => {
  const result = await run("UPDATE crops SET approval_status='removed',updated_at=CURRENT_TIMESTAMP WHERE crop_id=? AND approval_status<>'removed'", req.params.id);
  if (!result.meta.changes) return res.status(404).json({ error: "Crop listing not found." });
  res.json({ success: true, id: req.params.id });
});

app.get("/api/market-info", async (_req, res) => res.json({ marketInfo: await getMarketInfo() }));
app.put("/api/market-info", async (req, res) => {
  const { region, radiusKm, notice } = req.body;
  if (!String(region || "").trim() || !Number.isInteger(Number(radiusKm)) || Number(radiusKm) < 1 || Number(radiusKm) > 100) return res.status(400).json({ error: "Please check the submitted information." });
  await run("INSERT INTO market_settings(setting_id,region,radius_km,notice) VALUES(1,?,?,?) ON CONFLICT(setting_id) DO UPDATE SET region=excluded.region,radius_km=excluded.radius_km,notice=excluded.notice,updated_at=CURRENT_TIMESTAMP", region.trim(), Number(radiusKm), notice || "");
  res.json({ marketInfo: await getMarketInfo() });
});
app.post("/api/contacts", async (req, res) => {
  const { consumerName, consumerPhone, cropId, message } = req.body;
  const result = await run("INSERT INTO enquiries(crop_id,consumer_name,consumer_phone,message) VALUES(?,?,?,?)", cropId || null, consumerName || "", consumerPhone || "", message || "");
  res.status(201).json({ contactId: Number(result.meta.last_row_id) });
});

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeBase64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
async function tokenKey() {
  const secret = env.ADMIN_TOKEN_SECRET || env.ADMIN_PASSWORD;
  if (!secret) throw fail(500, "Set ADMIN_TOKEN_SECRET and ADMIN_PASSWORD in Cloudflare secrets.");
  return webcrypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function issueToken() {
  const payload = base64url(new TextEncoder().encode(JSON.stringify({ sub: "system_admin", exp: Date.now() + 8 * 60 * 60 * 1000 })));
  const signature = new Uint8Array(await webcrypto.subtle.sign("HMAC", await tokenKey(), new TextEncoder().encode(payload)));
  return `${payload}.${base64url(signature)}`;
}
async function isAdmin(req) {
  try {
    const token = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const [payload, signature] = token.split(".");
    if (!payload || !signature || !await webcrypto.subtle.verify("HMAC", await tokenKey(), decodeBase64url(signature), new TextEncoder().encode(payload))) return false;
    const claims = JSON.parse(new TextDecoder().decode(decodeBase64url(payload)));
    return claims.sub === "system_admin" && claims.exp > Date.now();
  } catch { return false; }
}
function requireAdmin(req, res, next) {
  isAdmin(req).then((valid) => valid ? next() : res.status(401).json({ error: "Administrator sign-in required." })).catch(next);
}
app.post("/api/admin/login", async (req, res) => {
  const suppliedUser = String(req.body.userId || "");
  const suppliedPassword = String(req.body.password || "");
  if (!env.ADMIN_PASSWORD || suppliedUser !== (env.ADMIN_USER || "admin") || suppliedPassword !== env.ADMIN_PASSWORD) return res.status(401).json({ error: "The user ID or password is incorrect." });
  res.json({ token: await issueToken(), admin: { id: "system_admin", name: "Administrator", role: "admin" } });
});
app.get("/api/admin/session", requireAdmin, (_req, res) => res.json({ admin: { id: "system_admin", name: "Administrator", role: "admin" } }));
app.delete("/api/admin/session", requireAdmin, (_req, res) => res.json({ success: true }));
app.use("/api/admin", requireAdmin);
app.get("/api/admin/dashboard", async (_req, res) => res.json({ stats: await getStats() }));
app.get("/api/admin/farmers", async (_req, res) => res.json({ farmers: await getUsers("farmer") }));
app.get("/api/admin/crops", async (_req, res) => res.json({ crops: await getCrops(true) }));
async function updateFarmerStatus(req, res, status) {
  const result = await run("UPDATE farmer_profiles SET verification_status=? WHERE farmer_id=?", status, req.params.id);
  if (!result.meta.changes) return res.status(404).json({ error: "Farmer not found." });
  res.json({ farmer: await getUser(req.params.id) });
}
app.put("/api/admin/farmers/:id/approve", (req, res) => updateFarmerStatus(req, res, "verified"));
app.put("/api/admin/farmers/:id/reject", (req, res) => updateFarmerStatus(req, res, "rejected"));
async function updateCropStatus(req, res, status) {
  const result = await run("UPDATE crops SET approval_status=?,flagged=0,flag_reason=NULL,updated_at=CURRENT_TIMESTAMP WHERE crop_id=? AND approval_status<>'removed'", status, req.params.id);
  if (!result.meta.changes) return res.status(404).json({ error: "Crop listing not found." });
  res.json({ crop: mapCrop(await first("SELECT * FROM crops WHERE crop_id=?", req.params.id)) });
}
app.put("/api/admin/crops/:id/approve", (req, res) => updateCropStatus(req, res, "approved"));
app.put("/api/admin/crops/:id/reject", (req, res) => updateCropStatus(req, res, "rejected"));
app.delete("/api/admin/crops/:id", async (req, res) => {
  const result = await run("UPDATE crops SET approval_status='removed',updated_at=CURRENT_TIMESTAMP WHERE crop_id=? AND approval_status<>'removed'", req.params.id);
  if (!result.meta.changes) return res.status(404).json({ error: "Crop listing not found." });
  res.json({ success: true, id: req.params.id });
});

app.get("/api/uploads/:key", async (req, res) => {
  const object = await env.UPLOADS.get(req.params.key);
  if (!object) return res.status(404).json({ error: "Image not found." });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  res.status(200).set(Object.fromEntries(headers.entries())).send(Buffer.from(await object.arrayBuffer()));
});
app.post("/api/uploads", upload.single("image"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose an image to upload." });
  const extension = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" }[req.file.mimetype];
  const key = `${randomUUID()}${extension}`;
  await env.UPLOADS.put(key, req.file.buffer, { httpMetadata: { contentType: req.file.mimetype } });
  res.status(201).json({ imageUrl: `/api/uploads/${key}` });
});

async function consumerExists(id) {
  return Boolean(await first("SELECT 1 AS ok FROM users WHERE user_id=? AND role='consumer'", id));
}
async function cartData(customerId) {
  const cart = await first("SELECT cart_id FROM carts WHERE consumer_user_id=?", customerId);
  if (!cart) return { cartId: null, items: [], subtotal: 0 };
  const rows = await all(`SELECT ci.quantity AS cart_quantity,c.*,u.user_id AS farmer_user_id,u.name AS farmer_name,u.phone_number AS farmer_phone,
    fp.farm_location AS farmer_location,fp.verification_status AS farmer_verification
    FROM cart_items ci JOIN crops c ON c.crop_id=ci.crop_id JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id
    JOIN users u ON u.user_id=fp.user_id WHERE ci.cart_id=? ORDER BY u.name,c.crop_name`, cart.cart_id);
  const items = rows.map((row) => {
    const quantity = Number(row.cart_quantity), stock = Number(row.quantity_available), price = Number(row.price);
    return { cropId: row.crop_id, cropName: row.crop_name, category: row.category, image: row.image_url || "", unit: row.unit,
      unitPrice: price, quantity, stock, lineTotal: money(price * quantity), availability: row.availability_status,
      approvalStatus: row.approval_status, pickupLocation: row.pickup_location, farmerId: row.farmer_id,
      farmerName: row.farmer_name, farmerLocation: row.farmer_location, farmerPhone: row.farmer_phone || "",
      farmerVerified: row.farmer_verification === "verified", canPurchase: row.approval_status === "approved" && row.farmer_verification === "verified" && row.availability_status === "available" && quantity <= stock };
  });
  return { cartId: cart.cart_id, items, subtotal: money(items.reduce((sum, item) => sum + item.lineTotal, 0)) };
}
app.get("/api/orders/cart/:customerId", async (req, res) => {
  if (!await consumerExists(req.params.customerId)) return res.status(404).json({ error: "Buyer account not found." });
  res.json({ cart: await cartData(req.params.customerId) });
});
app.post("/api/orders/cart/:customerId/items", async (req, res) => {
  const { customerId } = req.params, { cropId } = req.body, quantity = Number(req.body.quantity);
  if (!await consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  if (!(quantity > 0)) return res.status(400).json({ error: "Enter a valid quantity." });
  const crop = await first(`SELECT c.crop_id,c.quantity_available,c.availability_status,c.approval_status,fp.verification_status FROM crops c
    JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id WHERE c.crop_id=?`, cropId);
  if (!crop || crop.approval_status !== "approved" || crop.verification_status !== "verified") return res.status(404).json({ error: "This crop is not available to order." });
  if (crop.availability_status !== "available" || Number(crop.quantity_available) <= 0) return res.status(409).json({ error: "This crop is currently unavailable." });
  const cartId = (await first("SELECT cart_id FROM carts WHERE consumer_user_id=?", customerId))?.cart_id || `cart_${randomUUID()}`;
  const current = await first("SELECT quantity FROM cart_items WHERE cart_id=? AND crop_id=?", cartId, cropId);
  if (Number(current?.quantity || 0) + quantity > Number(crop.quantity_available)) return res.status(409).json({ error: "The cart quantity exceeds the available stock." });
  await batch([
    q("INSERT OR IGNORE INTO carts(cart_id,consumer_user_id) VALUES(?,?)", cartId, customerId),
    q(`INSERT INTO cart_items(cart_id,crop_id,quantity) VALUES(?,?,?) ON CONFLICT(cart_id,crop_id) DO UPDATE SET quantity=cart_items.quantity+excluded.quantity,updated_at=CURRENT_TIMESTAMP`, cartId, cropId, quantity),
    q("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE cart_id=?", cartId),
  ]);
  res.json({ cart: await cartData(customerId) });
});
app.put("/api/orders/cart/:customerId/items/:cropId", async (req, res) => {
  const { customerId, cropId } = req.params, quantity = Number(req.body.quantity);
  if (!await consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  if (!(quantity > 0)) return res.status(400).json({ error: "Enter a valid quantity." });
  const cart = await first("SELECT cart_id FROM carts WHERE consumer_user_id=?", customerId);
  const existing = cart && await first("SELECT quantity FROM cart_items WHERE cart_id=? AND crop_id=?", cart.cart_id, cropId);
  if (!existing) return res.status(404).json({ error: "Cart item not found." });
  const crop = await first(`SELECT c.quantity_available,c.availability_status,c.approval_status,fp.verification_status FROM crops c
    JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id WHERE c.crop_id=?`, cropId);
  if (!crop) return res.status(404).json({ error: "This crop is no longer available to order." });
  if (quantity > Number(existing.quantity) && (crop.approval_status !== "approved" || crop.verification_status !== "verified" || crop.availability_status !== "available" || quantity > Number(crop.quantity_available))) return res.status(409).json({ error: "The requested quantity exceeds available stock." });
  await batch([q("UPDATE cart_items SET quantity=?,updated_at=CURRENT_TIMESTAMP WHERE cart_id=? AND crop_id=?", quantity, cart.cart_id, cropId), q("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE cart_id=?", cart.cart_id)]);
  res.json({ cart: await cartData(customerId) });
});
app.delete("/api/orders/cart/:customerId/items/:cropId", async (req, res) => {
  if (!await consumerExists(req.params.customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const result = await run("DELETE FROM cart_items WHERE crop_id=? AND cart_id=(SELECT cart_id FROM carts WHERE consumer_user_id=?)", req.params.cropId, req.params.customerId);
  if (!result.meta.changes) return res.status(404).json({ error: "Cart item not found." });
  res.json({ cart: await cartData(req.params.customerId) });
});

async function getOrder(orderId) {
  const row = await first(`SELECT o.*,cu.name AS customer_name,cu.phone_number AS customer_phone,fu.name AS farmer_name,fu.phone_number AS farmer_phone,
    fp.farm_location AS farmer_location,pd.pickup_location,pd.pickup_date,pd.pickup_time,pd.customer_note
    FROM orders o JOIN users cu ON cu.user_id=o.consumer_user_id JOIN farmer_profiles fp ON fp.farmer_id=o.farmer_id
    JOIN users fu ON fu.user_id=fp.user_id JOIN pickup_details pd ON pd.order_id=o.order_id WHERE o.order_id=?`, orderId);
  if (!row) return null;
  const items = (await all("SELECT order_item_id,crop_id,crop_name,quantity,unit,unit_price,line_total FROM order_items WHERE order_id=? ORDER BY order_item_id", orderId))
    .map((item) => ({ id: item.order_item_id, cropId: item.crop_id, cropName: item.crop_name, quantity: Number(item.quantity), unit: item.unit, unitPrice: Number(item.unit_price), lineTotal: Number(item.line_total) }));
  return { id: row.order_id, checkoutId: row.checkout_id, customerId: row.consumer_user_id, farmerId: row.farmer_id,
    status: row.status, paymentMethod: row.payment_method, subtotal: Number(row.subtotal), createdAt: row.created_at, updatedAt: row.updated_at,
    customer: { id: row.consumer_user_id, name: row.customer_name, phone: row.customer_phone || "" },
    farmer: { id: row.farmer_id, name: row.farmer_name, phone: row.farmer_phone || "", location: row.farmer_location },
    pickup: { location: row.pickup_location, date: row.pickup_date, time: row.pickup_time, note: row.customer_note || "" }, items };
}
async function orderList(ids) { return Promise.all(ids.map((row) => getOrder(row.order_id))); }
app.get("/api/orders/customer/:customerId", async (req, res) => {
  if (!await consumerExists(req.params.customerId)) return res.status(404).json({ error: "Buyer account not found." });
  res.json({ orders: await orderList(await all("SELECT order_id FROM orders WHERE consumer_user_id=? ORDER BY created_at DESC", req.params.customerId)) });
});
app.get("/api/orders/customer/:customerId/checkout/:checkoutId", async (req, res) => {
  if (!await consumerExists(req.params.customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const ids = await all("SELECT order_id FROM orders WHERE consumer_user_id=? AND checkout_id=? ORDER BY created_at", req.params.customerId, req.params.checkoutId);
  if (!ids.length) return res.status(404).json({ error: "Order confirmation not found." });
  res.json({ orders: await orderList(ids) });
});
app.get("/api/orders/farmer/:farmerId", async (req, res) => {
  const farmer = await first("SELECT farmer_id FROM farmer_profiles WHERE farmer_id=? AND user_id=?", req.params.farmerId, req.params.farmerId);
  if (!farmer) return res.status(404).json({ error: "Farmer account not found." });
  res.json({ orders: await orderList(await all("SELECT order_id FROM orders WHERE farmer_id=? ORDER BY created_at DESC", farmer.farmer_id)) });
});

app.post("/api/orders/checkout", async (req, res) => {
  const { customerId, pickups } = req.body;
  if (!await consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const cart = await first("SELECT cart_id FROM carts WHERE consumer_user_id=?", customerId);
  if (!cart) return res.status(400).json({ error: "Your cart is empty." });
  const items = await all(`SELECT ci.crop_id,ci.quantity,c.crop_name,c.price,c.unit,c.quantity_available,c.availability_status,c.approval_status,c.farmer_id,c.pickup_location,
    fp.verification_status FROM cart_items ci JOIN crops c ON c.crop_id=ci.crop_id JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id WHERE ci.cart_id=?`, cart.cart_id);
  if (!items.length) return res.status(400).json({ error: "Your cart is empty." });
  const groups = new Map();
  for (const item of items) {
    if (item.approval_status !== "approved" || item.verification_status !== "verified" || item.availability_status !== "available" || Number(item.quantity) > Number(item.quantity_available)) return res.status(409).json({ error: `${item.crop_name} no longer has enough available stock. Review your cart and try again.` });
    if (!groups.has(item.farmer_id)) groups.set(item.farmer_id, []);
    groups.get(item.farmer_id).push(item);
  }
  if (!Array.isArray(pickups)) return res.status(400).json({ error: "Pickup details are required for each farmer." });
  const pickupByFarmer = new Map(pickups.map((pickup) => [pickup.farmerId, pickup]));
  const statements = [];
  const checkoutId = `checkout_${randomUUID()}`;
  const created = [];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const currentTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  for (const [farmerId, farmerItems] of groups) {
    const pickup = pickupByFarmer.get(farmerId);
    if (!pickup) return res.status(400).json({ error: "Choose pickup details for every farmer in your cart." });
    if (!farmerItems.some((item) => item.pickup_location === String(pickup.location || ""))) return res.status(400).json({ error: "Choose one of the listed pickup locations for this farmer." });
    const date = String(pickup.date || ""), parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return res.status(400).json({ error: "Choose a valid pickup date." });
    if (date < today) return res.status(400).json({ error: "Pickup date cannot be in the past." });
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(pickup.time || ""))) return res.status(400).json({ error: "Choose a valid pickup time." });
    if (date === today && pickup.time <= currentTime) return res.status(400).json({ error: "Choose a pickup time later today." });
    const orderId = `order_${randomUUID()}`;
    const subtotal = money(farmerItems.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0));
    created.push(orderId);
    statements.push(q("INSERT INTO orders(order_id,checkout_id,consumer_user_id,farmer_id,status,payment_method,subtotal) VALUES(?,?,?,?,'pending','cash_on_pickup',?)", orderId, checkoutId, customerId, farmerId, subtotal));
    statements.push(q("INSERT INTO pickup_details(order_id,pickup_location,pickup_date,pickup_time) VALUES(?,?,?,?)", orderId, pickup.location, date, pickup.time));
    for (const item of farmerItems) {
      const quantity = Number(item.quantity);
      statements.push(q(`UPDATE crops SET quantity_available=CASE
          WHEN quantity_available>=? AND availability_status='available' AND approval_status='approved'
            AND EXISTS(SELECT 1 FROM farmer_profiles WHERE farmer_id=crops.farmer_id AND verification_status='verified')
          THEN quantity_available-? ELSE -1 END,
        availability_status=CASE WHEN quantity_available>=? AND availability_status='available' AND approval_status='approved'
            AND EXISTS(SELECT 1 FROM farmer_profiles WHERE farmer_id=crops.farmer_id AND verification_status='verified')
          THEN CASE WHEN quantity_available-?<=0 THEN 'unavailable' ELSE 'available' END ELSE availability_status END,
        updated_at=CURRENT_TIMESTAMP WHERE crop_id=?`, quantity, quantity, quantity, quantity, item.crop_id));
      statements.push(q("INSERT INTO order_items(order_id,crop_id,crop_name,quantity,unit,unit_price,line_total) VALUES(?,?,?,?,?,?,?)", orderId, item.crop_id, item.crop_name, quantity, item.unit, Number(item.price), money(Number(item.price) * quantity)));
    }
  }
  statements.push(q("DELETE FROM cart_items WHERE cart_id=?", cart.cart_id), q("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE cart_id=?", cart.cart_id));
  try { await batch(statements); }
  catch (error) {
    if (/CHECK constraint|FOREIGN KEY constraint/i.test(error.message || "")) return res.status(409).json({ error: "Stock changed while checking out. Your order was not placed; review your cart and try again." });
    throw error;
  }
  res.status(201).json({ checkoutId, orders: await orderList(created.map((order_id) => ({ order_id }))) });
});

const allowedOrderMoves = { accepted: ["pending"], ready_for_pickup: ["accepted"], completed: ["ready_for_pickup"], cancelled: ["pending", "accepted", "ready_for_pickup"] };
app.put("/api/orders/:orderId/status", async (req, res) => {
  const { farmerId, status } = req.body;
  const current = await first("SELECT status FROM orders WHERE order_id=? AND farmer_id=?", req.params.orderId, farmerId);
  if (!current) return res.status(404).json({ error: "Order not found for this farmer." });
  if (!allowedOrderMoves[status]?.includes(current.status)) return res.status(409).json({ error: "That order status change is not allowed." });
  const result = await run("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND farmer_id=? AND status=?", status, req.params.orderId, farmerId, current.status);
  if (!result.meta.changes) return res.status(409).json({ error: "The order changed. Refresh and try again." });
  res.json({ order: await getOrder(req.params.orderId) });
});
app.put("/api/orders/:orderId/cancel", async (req, res) => {
  const result = await run("UPDATE orders SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND consumer_user_id=? AND status='pending'", req.params.orderId, req.body.customerId);
  if (!result.meta.changes) {
    const exists = await first("SELECT order_id FROM orders WHERE order_id=? AND consumer_user_id=?", req.params.orderId, req.body.customerId);
    return res.status(exists ? 409 : 404).json({ error: exists ? "Only pending orders can be cancelled by the buyer." : "Order not found for this buyer." });
  }
  res.json({ order: await getOrder(req.params.orderId) });
});

app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found." }));
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  const message = String(error.message || "");
  if (/UNIQUE constraint/i.test(message)) return res.status(409).json({ error: /idx_farmer_fruits_id_unique/.test(message) ? "That FRUITS Farmer ID is already linked to another account." : "A record with those details already exists." });
  if (/FOREIGN KEY constraint/i.test(message)) return res.status(400).json({ error: "The selected farmer or related record does not exist." });
  if (/CHECK constraint/i.test(message)) return res.status(400).json({ error: "The submitted values do not meet the data rules." });
  if (error.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "Images must be 5 MB or smaller." });
  if (error.status && error.status < 500) return res.status(error.status).json({ error: error.message });
  console.error(error);
  res.status(500).json({ error: "The server could not complete that request." });
});

app.listen(port);
export default httpServerHandler({ port });
