import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const schema = fs.readFileSync(path.join(root, "backend/database/schema.sql"), "utf8");
const listings = JSON.parse(fs.readFileSync(path.join(root, "backend/database/placeholder-listings.json"), "utf8"));
const sqlValue = (value) => value == null ? "NULL" : typeof value === "number" ? String(value) : `'${String(value).replace(/'/g, "''")}'`;

const inserts = listings.map((crop) => {
  const values = [crop.id, crop.cropName, crop.category, crop.description, crop.price, crop.unit, crop.quantity,
    crop.quantityUnit, "available", crop.image, crop.location, crop.sellerName, crop.sellerPhone, crop.location,
    crop.distanceKm, crop.harvestNote];
  return `INSERT OR IGNORE INTO placeholder_listings(listing_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,seller_name,seller_phone,seller_location,distance_km,harvest_note) VALUES(${values.map(sqlValue).join(",")});`;
}).join("\n");

const trigger = `CREATE TRIGGER IF NOT EXISTS restore_stock_after_order_cancel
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
END;`;

const migration = `${schema.trim()}\n\n${inserts}\n\n${trigger}\n`;
const directory = path.join(root, "cloudflare/migrations");
fs.mkdirSync(directory, { recursive: true });
fs.writeFileSync(path.join(directory, "0001_fieldfare.sql"), migration);
