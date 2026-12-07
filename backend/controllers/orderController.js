const crypto = require("node:crypto");
const { db } = require("../config/database");

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function money(value) { return Math.round((Number(value) + Number.EPSILON) * 100) / 100; }

function consumerExists(id) {
  return Boolean(db.prepare("SELECT 1 FROM users WHERE user_id=? AND role='consumer'").get(id));
}

function getCartData(customerId) {
  const cart = db.prepare("SELECT cart_id FROM carts WHERE consumer_user_id=?").get(customerId);
  if (!cart) return { cartId: null, items: [], subtotal: 0 };
  const rows = db.prepare(`SELECT ci.quantity AS cart_quantity,c.*,u.user_id AS farmer_user_id,u.name AS farmer_name,u.phone_number AS farmer_phone,
    fp.farm_location AS farmer_location,fp.verification_status AS farmer_verification
    FROM cart_items ci JOIN crops c ON c.crop_id=ci.crop_id JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id
    JOIN users u ON u.user_id=fp.user_id WHERE ci.cart_id=? ORDER BY u.name,c.crop_name`).all(cart.cart_id);
  const items = rows.map((row) => {
    const quantity = Number(row.cart_quantity);
    const stock = Number(row.quantity_available);
    const price = Number(row.price);
    return {
      cropId: row.crop_id,
      cropName: row.crop_name,
      category: row.category,
      image: row.image_url || "",
      unit: row.unit,
      unitPrice: price,
      quantity,
      stock,
      lineTotal: money(price * quantity),
      availability: row.availability_status,
      approvalStatus: row.approval_status,
      pickupLocation: row.pickup_location,
      farmerId: row.farmer_id,
      farmerName: row.farmer_name,
      farmerLocation: row.farmer_location,
      farmerPhone: row.farmer_phone || "",
      farmerVerified: row.farmer_verification === "verified",
      canPurchase: row.approval_status === "approved" && row.farmer_verification === "verified" && row.availability_status === "available" && quantity <= stock,
    };
  });
  return { cartId: cart.cart_id, items, subtotal: money(items.reduce((sum, item) => sum + item.lineTotal, 0)) };
}

function cart(req, res) {
  const customerId = req.params.customerId;
  if (!consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  res.json({ cart: getCartData(customerId) });
}

function addCartItem(req, res) {
  const { customerId } = req.params;
  const { cropId } = req.body;
  const quantity = Number(req.body.quantity);
  if (!consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const add = db.transaction(() => {
    const crop = db.prepare(`SELECT c.crop_id,c.quantity_available,c.availability_status,c.approval_status,fp.verification_status
      FROM crops c JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id WHERE c.crop_id=?`).get(cropId);
    if (!crop || crop.approval_status !== "approved" || crop.verification_status !== "verified") fail(404, "This crop is not available to order.");
    if (crop.availability_status !== "available" || Number(crop.quantity_available) <= 0) fail(409, "This crop is currently unavailable.");
    const cartId = db.prepare("SELECT cart_id FROM carts WHERE consumer_user_id=?").get(customerId)?.cart_id || `cart_${crypto.randomUUID()}`;
    db.prepare("INSERT OR IGNORE INTO carts(cart_id,consumer_user_id) VALUES(?,?)").run(cartId, customerId);
    const current = db.prepare("SELECT quantity FROM cart_items WHERE cart_id=? AND crop_id=?").get(cartId, cropId);
    if (Number(current?.quantity || 0) + quantity > Number(crop.quantity_available)) fail(409, "The cart quantity exceeds the available stock.");
    db.prepare(`INSERT INTO cart_items(cart_id,crop_id,quantity) VALUES(?,?,?)
      ON CONFLICT(cart_id,crop_id) DO UPDATE SET quantity=cart_items.quantity+excluded.quantity,updated_at=CURRENT_TIMESTAMP`).run(cartId, cropId, quantity);
    db.prepare("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE cart_id=?").run(cartId);
  });
  add();
  res.status(200).json({ cart: getCartData(customerId) });
}

function updateCartItem(req, res) {
  const { customerId, cropId } = req.params;
  const quantity = Number(req.body.quantity);
  if (!consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const update = db.transaction(() => {
    const cart = db.prepare("SELECT cart_id FROM carts WHERE consumer_user_id=?").get(customerId);
    if (!cart) fail(404, "Cart item not found.");
    const existing = db.prepare("SELECT quantity FROM cart_items WHERE cart_id=? AND crop_id=?").get(cart.cart_id, cropId);
    if (!existing) fail(404, "Cart item not found.");
    const crop = db.prepare(`SELECT c.quantity_available,c.availability_status,c.approval_status,fp.verification_status
      FROM crops c JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id WHERE c.crop_id=?`).get(cropId);
    if (!crop) fail(404, "This crop is no longer available to order.");
    if (quantity > Number(existing.quantity) && (crop.approval_status !== "approved" || crop.verification_status !== "verified" || crop.availability_status !== "available" || quantity > Number(crop.quantity_available))) {
      fail(409, "The requested quantity exceeds available stock.");
    }
    const result = db.prepare("UPDATE cart_items SET quantity=?,updated_at=CURRENT_TIMESTAMP WHERE cart_id=? AND crop_id=?").run(quantity, cart.cart_id, cropId);
    if (!result.changes) fail(404, "Cart item not found.");
    db.prepare("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE cart_id=?").run(cart.cart_id);
  });
  update();
  res.json({ cart: getCartData(customerId) });
}

function removeCartItem(req, res) {
  const { customerId, cropId } = req.params;
  if (!consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const result = db.prepare(`DELETE FROM cart_items WHERE crop_id=? AND cart_id=(SELECT cart_id FROM carts WHERE consumer_user_id=?)`).run(cropId, customerId);
  if (!result.changes) return res.status(404).json({ error: "Cart item not found." });
  res.json({ cart: getCartData(customerId) });
}

function mapOrder(orderId) {
  const row = db.prepare(`SELECT o.*,cu.name AS customer_name,cu.phone_number AS customer_phone,
    fu.name AS farmer_name,fu.phone_number AS farmer_phone,fp.farm_location AS farmer_location,
    pd.pickup_location,pd.pickup_date,pd.pickup_time,pd.customer_note
    FROM orders o JOIN users cu ON cu.user_id=o.consumer_user_id
    JOIN farmer_profiles fp ON fp.farmer_id=o.farmer_id JOIN users fu ON fu.user_id=fp.user_id
    JOIN pickup_details pd ON pd.order_id=o.order_id WHERE o.order_id=?`).get(orderId);
  if (!row) return null;
  const items = db.prepare("SELECT order_item_id,crop_id,crop_name,quantity,unit,unit_price,line_total FROM order_items WHERE order_id=? ORDER BY order_item_id").all(orderId)
    .map((item) => ({ id: item.order_item_id, cropId: item.crop_id, cropName: item.crop_name, quantity: Number(item.quantity), unit: item.unit, unitPrice: Number(item.unit_price), lineTotal: Number(item.line_total) }));
  return {
    id: row.order_id, checkoutId: row.checkout_id, customerId: row.consumer_user_id, farmerId: row.farmer_id,
    status: row.status, paymentMethod: row.payment_method, subtotal: Number(row.subtotal),
    createdAt: row.created_at, updatedAt: row.updated_at,
    customer: { id: row.consumer_user_id, name: row.customer_name, phone: row.customer_phone || "" },
    farmer: { id: row.farmer_id, name: row.farmer_name, phone: row.farmer_phone || "", location: row.farmer_location },
    pickup: { location: row.pickup_location, date: row.pickup_date, time: row.pickup_time, note: row.customer_note || "" },
    items,
  };
}

function listCustomerOrders(req, res) {
  const customerId = req.params.customerId;
  if (!consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const ids = db.prepare("SELECT order_id FROM orders WHERE consumer_user_id=? ORDER BY created_at DESC").all(customerId);
  res.json({ orders: ids.map((row) => mapOrder(row.order_id)) });
}

function getCheckout(req, res) {
  const { customerId, checkoutId } = req.params;
  if (!consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const ids = db.prepare("SELECT order_id FROM orders WHERE consumer_user_id=? AND checkout_id=? ORDER BY created_at").all(customerId, checkoutId);
  if (!ids.length) return res.status(404).json({ error: "Order confirmation not found." });
  res.json({ orders: ids.map((row) => mapOrder(row.order_id)) });
}

function listFarmerOrders(req, res) {
  const farmer = db.prepare("SELECT farmer_id FROM farmer_profiles WHERE farmer_id=? AND user_id=?").get(req.params.farmerId, req.params.farmerId);
  if (!farmer) return res.status(404).json({ error: "Farmer account not found." });
  const ids = db.prepare("SELECT order_id FROM orders WHERE farmer_id=? ORDER BY created_at DESC").all(farmer.farmer_id);
  res.json({ orders: ids.map((row) => mapOrder(row.order_id)) });
}

function checkout(req, res) {
  const { customerId, pickups } = req.body;
  if (!consumerExists(customerId)) return res.status(404).json({ error: "Buyer account not found." });
  const created = [];
  const checkoutId = `checkout_${crypto.randomUUID()}`;
  const place = db.transaction(() => {
    const cart = db.prepare("SELECT cart_id FROM carts WHERE consumer_user_id=?").get(customerId);
    if (!cart) fail(400, "Your cart is empty.");
    const rows = db.prepare(`SELECT ci.crop_id,ci.quantity,c.crop_name,c.price,c.unit,c.quantity_available,c.availability_status,c.approval_status,c.farmer_id,c.pickup_location,
      fp.verification_status FROM cart_items ci JOIN crops c ON c.crop_id=ci.crop_id
      JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id WHERE ci.cart_id=?`).all(cart.cart_id);
    if (!rows.length) fail(400, "Your cart is empty.");
    const groups = new Map();
    for (const item of rows) {
      const qty = Number(item.quantity);
      if (item.approval_status !== "approved" || item.verification_status !== "verified" || item.availability_status !== "available" || qty > Number(item.quantity_available)) {
        fail(409, `${item.crop_name} no longer has enough available stock. Review your cart and try again.`);
      }
      if (!groups.has(item.farmer_id)) groups.set(item.farmer_id, []);
      groups.get(item.farmer_id).push(item);
    }
    if (!Array.isArray(pickups)) fail(400, "Pickup details are required for each farmer.");
    const pickupByFarmer = new Map(pickups.map((pickup) => [pickup.farmerId, pickup]));
    for (const [farmerId, items] of groups) {
      const pickup = pickupByFarmer.get(farmerId);
      if (!pickup) fail(400, "Choose pickup details for every farmer in your cart.");
      const allowedLocations = new Set(items.map((item) => item.pickup_location));
      if (!allowedLocations.has(String(pickup.location || ""))) fail(400, "Choose one of the listed pickup locations for this farmer.");
      const pickupDate = String(pickup.date || "");
      const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(pickupDate) ? new Date(`${pickupDate}T00:00:00Z`) : null;
      if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== pickupDate) fail(400, "Choose a valid pickup date.");
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
      if (pickup.date < today) fail(400, "Pickup date cannot be in the past.");
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(pickup.time || ""))) fail(400, "Choose a valid pickup time.");
      if (pickup.date === today) {
        const currentTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
        if (pickup.time <= currentTime) fail(400, "Choose a pickup time later today.");
      }
      const orderId = `order_${crypto.randomUUID()}`;
      const subtotal = money(items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0));
      db.prepare("INSERT INTO orders(order_id,checkout_id,consumer_user_id,farmer_id,status,payment_method,subtotal) VALUES(?,?,?,?, 'pending','cash_on_pickup',?)")
        .run(orderId, checkoutId, customerId, farmerId, subtotal);
      db.prepare("INSERT INTO pickup_details(order_id,pickup_location,pickup_date,pickup_time) VALUES(?,?,?,?)")
        .run(orderId, pickup.location, pickup.date, pickup.time);
      const addItem = db.prepare("INSERT INTO order_items(order_id,crop_id,crop_name,quantity,unit,unit_price,line_total) VALUES(?,?,?,?,?,?,?)");
      for (const item of items) {
        const quantity = Number(item.quantity);
        const reserved = db.prepare(`UPDATE crops SET quantity_available=quantity_available-?,
          availability_status=CASE WHEN quantity_available-?<=0 THEN 'unavailable' ELSE 'available' END,updated_at=CURRENT_TIMESTAMP
          WHERE crop_id=? AND approval_status='approved' AND availability_status='available' AND quantity_available>=?
          AND EXISTS(SELECT 1 FROM farmer_profiles fp WHERE fp.farmer_id=crops.farmer_id AND fp.verification_status='verified')`)
          .run(quantity, quantity, item.crop_id, quantity);
        if (!reserved.changes) fail(409, `${item.crop_name} just sold out. Your order was not placed; review your cart and try again.`);
        addItem.run(orderId, item.crop_id, item.crop_name, quantity, item.unit, Number(item.price), money(Number(item.price) * quantity));
      }
      created.push(orderId);
    }
    db.prepare("DELETE FROM cart_items WHERE cart_id=?").run(cart.cart_id);
    db.prepare("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE cart_id=?").run(cart.cart_id);
  });
  place();
  res.status(201).json({ checkoutId, orders: created.map(mapOrder) });
}

function changeStatus(req, res) {
  const { orderId } = req.params;
  const { farmerId, status } = req.body;
  const allowed = {
    accepted: ["pending"],
    ready_for_pickup: ["accepted"],
    completed: ["ready_for_pickup"],
    cancelled: ["pending", "accepted", "ready_for_pickup"],
  };
  const update = db.transaction(() => {
    const order = db.prepare("SELECT * FROM orders WHERE order_id=? AND farmer_id=?").get(orderId, farmerId);
    if (!order) fail(404, "Order not found for this farmer.");
    if (!allowed[status] || !allowed[status].includes(order.status)) fail(409, "That order status change is not allowed.");
    const changed = db.prepare("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status=?").run(status, orderId, order.status);
    if (!changed.changes) fail(409, "The order changed. Refresh and try again.");
    if (status === "cancelled") {
      const items = db.prepare("SELECT crop_id,quantity FROM order_items WHERE order_id=? AND crop_id IS NOT NULL").all(orderId);
      for (const item of items) {
        db.prepare(`UPDATE crops SET quantity_available=quantity_available+?,
          availability_status=CASE WHEN availability_status='unavailable' AND quantity_available=0 THEN 'available' ELSE availability_status END,
          updated_at=CURRENT_TIMESTAMP
          WHERE crop_id=?`).run(Number(item.quantity), item.crop_id);
      }
    }
  });
  update();
  res.json({ order: mapOrder(orderId) });
}

function cancelCustomerOrder(req, res) {
  const { orderId } = req.params;
  const { customerId } = req.body;
  const update = db.transaction(() => {
    const order = db.prepare("SELECT * FROM orders WHERE order_id=? AND consumer_user_id=?").get(orderId, customerId);
    if (!order) fail(404, "Order not found for this buyer.");
    if (order.status !== "pending") fail(409, "Only pending orders can be cancelled by the buyer.");
    db.prepare("UPDATE orders SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending'").run(orderId);
    const items = db.prepare("SELECT crop_id,quantity FROM order_items WHERE order_id=? AND crop_id IS NOT NULL").all(orderId);
    for (const item of items) {
      db.prepare(`UPDATE crops SET quantity_available=quantity_available+?,
        availability_status=CASE WHEN availability_status='unavailable' AND quantity_available=0 THEN 'available' ELSE availability_status END,
        updated_at=CURRENT_TIMESTAMP
        WHERE crop_id=?`).run(Number(item.quantity), item.crop_id);
    }
  });
  update();
  res.json({ order: mapOrder(orderId) });
}

module.exports = { cart, addCartItem, updateCartItem, removeCartItem, listCustomerOrders, getCheckout, listFarmerOrders, checkout, changeStatus, cancelCustomerOrder };
