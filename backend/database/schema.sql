CREATE TABLE IF NOT EXISTS users (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 120),
  phone_number TEXT UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('farmer','consumer','admin')),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK(preferred_language IN ('en','hi','kn')),
  location TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_seeded INTEGER NOT NULL DEFAULT 0 CHECK(is_seeded IN (0,1))
);
CREATE TABLE IF NOT EXISTS farmer_profiles (
  farmer_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
  village TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  farm_location TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending','verified','rejected')),
  fruits_farmer_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS admin_records (
  admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS crops (
  crop_id TEXT PRIMARY KEY,
  farmer_id TEXT NOT NULL REFERENCES farmer_profiles(farmer_id) ON DELETE RESTRICT,
  crop_name TEXT NOT NULL CHECK(length(crop_name) BETWEEN 1 AND 140),
  category TEXT NOT NULL CHECK(category IN ('vegetables','fruits','grains','pulses')),
  description TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL CHECK(price > 0),
  unit TEXT NOT NULL DEFAULT 'kg' CHECK(unit IN ('kg','bunch')),
  quantity_available REAL NOT NULL CHECK(quantity_available >= 0),
  quantity_unit TEXT NOT NULL DEFAULT 'kg',
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK(availability_status IN ('available','unavailable')),
  image_url TEXT,
  pickup_location TEXT NOT NULL,
  distance_km REAL NOT NULL DEFAULT 0 CHECK(distance_km >= 0),
  harvest_note TEXT NOT NULL DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK(approval_status IN ('pending','approved','rejected','flagged','removed')),
  flag_reason TEXT,
  flagged INTEGER NOT NULL DEFAULT 0 CHECK(flagged IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK(availability_status <> 'available' OR quantity_available > 0)
);
CREATE TABLE IF NOT EXISTS enquiries (
  enquiry_id INTEGER PRIMARY KEY AUTOINCREMENT,
  crop_id TEXT REFERENCES crops(crop_id) ON DELETE SET NULL,
  consumer_name TEXT NOT NULL DEFAULT '',
  consumer_phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS market_settings (
  setting_id INTEGER PRIMARY KEY CHECK(setting_id = 1),
  region TEXT NOT NULL,
  radius_km INTEGER NOT NULL DEFAULT 10 CHECK(radius_km > 0),
  notice TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS placeholder_listings (
  listing_id TEXT PRIMARY KEY,
  crop_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('vegetables','fruits','grains','pulses')),
  description TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL CHECK(price > 0),
  unit TEXT NOT NULL DEFAULT 'kg' CHECK(unit IN ('kg','bunch')),
  quantity_available REAL NOT NULL CHECK(quantity_available > 0),
  quantity_unit TEXT NOT NULL DEFAULT 'kg',
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK(availability_status='available'),
  image_url TEXT NOT NULL,
  pickup_location TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  seller_phone TEXT NOT NULL,
  seller_location TEXT NOT NULL,
  distance_km REAL NOT NULL DEFAULT 0 CHECK(distance_km >= 0),
  harvest_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS carts (
  cart_id TEXT PRIMARY KEY,
  consumer_user_id TEXT NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS cart_items (
  cart_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
  cart_id TEXT NOT NULL REFERENCES carts(cart_id) ON DELETE CASCADE,
  crop_id TEXT NOT NULL REFERENCES crops(crop_id) ON DELETE CASCADE,
  quantity REAL NOT NULL CHECK(quantity > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(cart_id,crop_id)
);
CREATE TABLE IF NOT EXISTS orders (
  order_id TEXT PRIMARY KEY,
  checkout_id TEXT NOT NULL,
  consumer_user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  farmer_id TEXT NOT NULL REFERENCES farmer_profiles(farmer_id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','ready_for_pickup','completed','cancelled')),
  payment_method TEXT NOT NULL DEFAULT 'cash_on_pickup' CHECK(payment_method='cash_on_pickup'),
  subtotal REAL NOT NULL CHECK(subtotal > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_items (
  order_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
  crop_id TEXT REFERENCES crops(crop_id) ON DELETE SET NULL,
  crop_name TEXT NOT NULL,
  quantity REAL NOT NULL CHECK(quantity > 0),
  unit TEXT NOT NULL CHECK(unit IN ('kg','bunch')),
  unit_price REAL NOT NULL CHECK(unit_price > 0),
  line_total REAL NOT NULL CHECK(line_total > 0)
);
CREATE TABLE IF NOT EXISTS pickup_details (
  pickup_id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(order_id) ON DELETE CASCADE,
  pickup_location TEXT NOT NULL,
  pickup_date TEXT NOT NULL,
  pickup_time TEXT NOT NULL,
  customer_note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_placeholder_market ON placeholder_listings(category, price, pickup_location);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_farmer_status ON farmer_profiles(verification_status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_farmer_fruits_id_unique ON farmer_profiles(fruits_farmer_id COLLATE NOCASE) WHERE fruits_farmer_id IS NOT NULL AND fruits_farmer_id <> '';
CREATE INDEX IF NOT EXISTS idx_crop_market ON crops(approval_status, category, availability_status);
CREATE INDEX IF NOT EXISTS idx_crop_name ON crops(crop_name);
CREATE INDEX IF NOT EXISTS idx_crop_price ON crops(price);
CREATE INDEX IF NOT EXISTS idx_crop_location ON crops(pickup_location);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON cart_items(cart_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(consumer_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_farmer_status ON orders(farmer_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
