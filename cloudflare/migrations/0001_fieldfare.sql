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

INSERT OR IGNORE INTO placeholder_listings(listing_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,seller_name,seller_phone,seller_location,distance_km,harvest_note) VALUES('market_sample_tomatoes','Vine Tomatoes','vegetables','Ripe, freshly picked tomatoes from a nearby farm.',28,'kg',42,'kg','available','assets/img/tomatoes.jpg','Hesaraghatta, Bengaluru Rural','Local Grower','','Hesaraghatta, Bengaluru Rural',4,'Picked this morning');
INSERT OR IGNORE INTO placeholder_listings(listing_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,seller_name,seller_phone,seller_location,distance_km,harvest_note) VALUES('market_sample_spinach','Fresh Spinach','vegetables','Tender spinach bunches, ready for today''s cooking.',15,'bunch',30,'bunches','available','assets/img/spinach.jpg','Nelamangala, Bengaluru Rural','Local Grower','','Nelamangala, Bengaluru Rural',8,'Available until 11:00 AM');
INSERT OR IGNORE INTO placeholder_listings(listing_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,seller_name,seller_phone,seller_location,distance_km,harvest_note) VALUES('market_sample_mangoes','Seasonal Mangoes','fruits','Sweet seasonal mangoes in a small-batch harvest.',60,'kg',25,'kg','available','assets/img/mango.jpg','Devanahalli, Bengaluru Rural','Local Grower','','Devanahalli, Bengaluru Rural',12,'Seasonal harvest');
INSERT OR IGNORE INTO placeholder_listings(listing_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,seller_name,seller_phone,seller_location,distance_km,harvest_note) VALUES('market_sample_potatoes','Farm Potatoes','vegetables','Clean, firm potatoes from a local harvest.',32,'kg',55,'kg','available','assets/img/potatoes.jpg','Doddaballapur, Bengaluru Rural','Local Grower','','Doddaballapur, Bengaluru Rural',16,'Pickup by arrangement');
INSERT OR IGNORE INTO placeholder_listings(listing_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,seller_name,seller_phone,seller_location,distance_km,harvest_note) VALUES('market_sample_bananas','Yelakki Bananas','fruits','Small, naturally ripened local bananas.',38,'kg',24,'kg','available','assets/img/banana.jpg','Hesaraghatta, Bengaluru Rural','Local Grower','','Hesaraghatta, Bengaluru Rural',6,'Ready for pickup today');
INSERT OR IGNORE INTO placeholder_listings(listing_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,seller_name,seller_phone,seller_location,distance_km,harvest_note) VALUES('market_sample_ragi','Finger Millet (Ragi)','grains','Locally grown finger millet, cleaned and ready to take home.',45,'kg',35,'kg','available','assets/img/ragi.jpg','Nelamangala, Bengaluru Rural','Local Grower','','Nelamangala, Bengaluru Rural',10,'Small farm batch');

CREATE TRIGGER IF NOT EXISTS restore_stock_after_order_cancel
AFTER UPDATE OF status ON orders
WHEN OLD.status <> 'cancelled' AND NEW.status = 'cancelled'
BEGIN
  UPDATE crops
  SET quantity_available = quantity_available + (
        SELECT COALESCE(SUM(quantity), 0) FROM order_items
        WHERE order_id = NEW.order_id AND crop_id = crops.crop_id
      ),
      availability_status = CASE
        WHEN availability_status = 'unavailable' AND quantity_available = 0
          AND EXISTS (SELECT 1 FROM order_items WHERE order_id = NEW.order_id AND crop_id = crops.crop_id)
        THEN 'available' ELSE availability_status END,
      updated_at = CURRENT_TIMESTAMP
  WHERE crop_id IN (SELECT crop_id FROM order_items WHERE order_id = NEW.order_id AND crop_id IS NOT NULL);
END;
