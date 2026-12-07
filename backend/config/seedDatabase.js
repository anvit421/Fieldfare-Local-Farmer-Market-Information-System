const listings = require("../database/placeholder-listings.json");
const { db } = require("./database");

function seedDatabase() {
  const add = db.prepare(`INSERT INTO placeholder_listings(
    listing_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,
    availability_status,image_url,pickup_location,seller_name,seller_phone,seller_location,distance_km,harvest_note
  ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(listing_id) DO UPDATE SET
    crop_name=excluded.crop_name,category=excluded.category,description=excluded.description,
    price=excluded.price,unit=excluded.unit,quantity_available=excluded.quantity_available,
    quantity_unit=excluded.quantity_unit,image_url=excluded.image_url,pickup_location=excluded.pickup_location,
    seller_name=excluded.seller_name,seller_phone=excluded.seller_phone,seller_location=excluded.seller_location,
    distance_km=excluded.distance_km,harvest_note=excluded.harvest_note`);
  const seed = db.transaction(() => {
    for (const crop of listings) {
      add.run(crop.id,crop.cropName,crop.category,crop.description,crop.price,crop.unit,crop.quantity,
        crop.quantityUnit,"available",crop.image,crop.location,crop.sellerName,crop.sellerPhone,crop.location,
        crop.distanceKm,crop.harvestNote);
    }
  });
  seed();
}

module.exports = seedDatabase;
