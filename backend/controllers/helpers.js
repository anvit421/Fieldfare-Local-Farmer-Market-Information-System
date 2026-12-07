const { db } = require("../config/database");

const USER_SELECT = `
SELECT u.user_id,u.name,u.phone_number,u.role,u.preferred_language,u.location,u.created_at,u.is_seeded,
fp.village,fp.district,fp.state,fp.farm_location,fp.verification_status,fp.fruits_farmer_id
FROM users u LEFT JOIN farmer_profiles fp ON fp.user_id=u.user_id`;

function mapUser(row) {
  if (!row) return null;
  const user = { id: row.user_id, name: row.name, phone: row.phone_number || "", role: row.role,
    preferredLanguage: row.preferred_language, location: row.role === "farmer" ? row.farm_location : row.location || "", createdAt: row.created_at,
    demoAccount: Boolean(row.is_seeded) };
  if (row.role === "farmer") Object.assign(user, { village: row.village, district: row.district, state: row.state,
    verificationStatus: row.verification_status, fruitsFarmerId: row.fruits_farmer_id || "" });
  return user;
}
function mapCrop(row) {
  if (!row) return null;
  return { id: row.crop_id, farmerId: row.farmer_id, cropName: row.crop_name, category: row.category,
    description: row.description || "", price: Number(row.price), unit: row.unit, quantity: Number(row.quantity_available),
    quantityUnit: row.quantity_unit, availability: row.availability_status, location: row.pickup_location,
    distanceKm: Number(row.distance_km), harvestNote: row.harvest_note || "", image: row.image_url || "",
    approvalStatus: row.approval_status, flagged: Boolean(row.flagged), flagReason: row.flag_reason || "",
    createdAt: row.created_at, updatedAt: row.updated_at };
}
function mapPlaceholder(row) {
  const farmerId = `market_${row.listing_id}`;
  return {
    id: row.listing_id, farmerId, cropName: row.crop_name, category: row.category,
    description: row.description || "", price: Number(row.price), unit: row.unit,
    quantity: Number(row.quantity_available), quantityUnit: row.quantity_unit,
    availability: row.availability_status, location: row.pickup_location,
    distanceKm: Number(row.distance_km), harvestNote: row.harvest_note || "",
    image: row.image_url, approvalStatus: "approved", flagged: false, flagReason: "",
    createdAt: row.created_at, updatedAt: row.created_at,
    farmer: {
      id: farmerId, name: row.seller_name, phone: row.seller_phone,
      location: row.seller_location, role: "farmer", preferredLanguage: "en",
      verificationStatus: "verified", placeholder: true,
    },
  };
}
function getUsers({ role } = {}) {
  return (role ? db.prepare(USER_SELECT + " WHERE u.role=? ORDER BY u.created_at DESC").all(role)
    : db.prepare(USER_SELECT + " ORDER BY u.created_at DESC").all()).map(mapUser);
}
function getUser(id) { return mapUser(db.prepare(USER_SELECT + " WHERE u.user_id=?").get(id)); }
function getCrops({ includeRemoved = false } = {}) {
  return db.prepare("SELECT * FROM crops" + (includeRemoved ? "" : " WHERE approval_status<>'removed'") + " ORDER BY created_at DESC").all().map(mapCrop);
}
function getPlaceholders() {
  return db.prepare("SELECT * FROM placeholder_listings ORDER BY created_at DESC").all().map(mapPlaceholder);
}
function getMarketInfo() {
  const row = db.prepare("SELECT region,radius_km,notice FROM market_settings WHERE setting_id=1").get();
  return row ? { region: row.region, radiusKm: Number(row.radius_km), notice: row.notice || "" } : { region: "Bengaluru Rural", radiusKm: 10, notice: "" };
}
function getStats() {
  const row = db.prepare(`SELECT
    (SELECT COUNT(*) FROM users WHERE role='farmer') farmers,
    (SELECT COUNT(*) FROM farmer_profiles WHERE verification_status='pending') pendingFarmers,
    (SELECT COUNT(*) FROM farmer_profiles WHERE verification_status='verified') approvedFarmers,
    (SELECT COUNT(*) FROM crops WHERE approval_status<>'removed') listings,
    (SELECT COUNT(*) FROM crops WHERE approval_status='pending') pendingListings,
    (SELECT COUNT(*) FROM crops WHERE approval_status='approved') approvedListings,
    (SELECT COUNT(*) FROM crops WHERE approval_status='rejected') rejectedListings,
    (SELECT COUNT(*) FROM crops WHERE approval_status='flagged' OR flagged=1 OR price<=0) flaggedListings`).get();
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value)]));
}
module.exports = { USER_SELECT, mapUser, mapCrop, mapPlaceholder, getUsers, getUser, getCrops, getPlaceholders, getMarketInfo, getStats };
