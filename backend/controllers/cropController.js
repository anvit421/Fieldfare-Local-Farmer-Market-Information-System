const crypto=require("node:crypto");
const {db}=require("../config/database");
const {mapCrop,mapPlaceholder,getCrops,getPlaceholders,getUser}=require("./helpers");
function buildFilter(req){
 const where=[],values=[];
 if(req.query.includeAll!=="1")where.push("c.approval_status='approved'","fp.verification_status='verified'");
 else where.push("c.approval_status<>'removed'");
 if(req.query.q){where.push("(c.crop_name LIKE ? OR c.description LIKE ?)");values.push(`%${req.query.q.trim()}%`,`%${req.query.q.trim()}%`);}
 if(req.query.category&&req.query.category!=="all"){where.push("c.category=?");values.push(req.query.category);}
 if(req.query.location&&req.query.location!=="all"){where.push("(c.pickup_location LIKE ? OR fp.village LIKE ? OR fp.district LIKE ?)");const l=`%${req.query.location.trim()}%`;values.push(l,l,l);}
 if(req.query.maxPrice&&Number.isFinite(Number(req.query.maxPrice))){where.push("c.price<=?");values.push(Number(req.query.maxPrice));}
 if(req.query.minPrice&&Number.isFinite(Number(req.query.minPrice))){where.push("c.price>=?");values.push(Number(req.query.minPrice));}
 if(req.query.availableOnly==="1")where.push("c.availability_status='available'","c.quantity_available>0");
 if(req.query.distance&&Number.isFinite(Number(req.query.distance))){where.push("c.distance_km<=?");values.push(Number(req.query.distance));}
 return {where,values,orderBy:req.query.sort==="price-desc"?"c.price DESC":req.query.sort==="price-asc"?"c.price ASC":"c.created_at DESC"};
}
function placeholderMatches(c,query){
 const q=String(query.q||"").trim().toLowerCase();
 if(q&&!(`${c.cropName} ${c.description}`.toLowerCase().includes(q)))return false;
 if(query.category&&query.category!=="all"&&c.category!==query.category)return false;
 if(query.location&&query.location!=="all"&&!c.location.toLowerCase().includes(query.location.trim().toLowerCase()))return false;
 if(query.maxPrice&&Number.isFinite(Number(query.maxPrice))&&c.price>Number(query.maxPrice))return false;
 if(query.minPrice&&Number.isFinite(Number(query.minPrice))&&c.price<Number(query.minPrice))return false;
 if(query.availableOnly==="1"&&(c.availability!=="available"||c.quantity<=0))return false;
 if(query.distance&&Number.isFinite(Number(query.distance))&&c.distanceKm>Number(query.distance))return false;
 return true;
}
function list(req,res){
 const {where,values,orderBy}=buildFilter(req);
 const rows=db.prepare(`SELECT c.* FROM crops c JOIN farmer_profiles fp ON fp.farmer_id=c.farmer_id WHERE ${where.join(" AND ")} ORDER BY ${orderBy}`).all(...values).map(mapCrop);
 const placeholders=req.query.includeAll==="1"?[]:getPlaceholders().filter(c=>placeholderMatches(c,req.query));
 const crops=[...rows,...placeholders].sort((a,b)=>req.query.sort==="price-asc"?a.price-b.price:req.query.sort==="price-desc"?b.price-a.price:String(b.createdAt).localeCompare(String(a.createdAt)));
 res.json({crops});
}
function show(req,res){
 const row=db.prepare("SELECT * FROM crops WHERE crop_id=? AND approval_status<>'removed'").get(req.params.id);
 if(row){const crop=mapCrop(row);crop.farmer=getUser(crop.farmerId);return res.json({crop});}
 const placeholder=db.prepare("SELECT * FROM placeholder_listings WHERE listing_id=?").get(req.params.id);
 if(placeholder)return res.json({crop:mapPlaceholder(placeholder)});
 res.status(404).json({error:"Crop listing not found."});
}
function save(req,res){
 const b=req.body,id=req.params.id||b.id||`crop_${crypto.randomUUID()}`,now=new Date().toISOString();
 const values=[b.farmerId,b.cropName.trim(),b.category,b.description||"",Number(b.price),b.unit||"kg",Number(b.quantity),b.quantityUnit||b.unit||"kg",b.availability||"available",b.image||"",b.location.trim(),Number(b.distanceKm||0),b.harvestNote||"",req.params.id?"pending":(b.approvalStatus||"pending"),b.flagReason||null,Boolean(b.flagged)?1:0,now];
 if(req.params.id){const r=db.prepare(`UPDATE crops SET farmer_id=?,crop_name=?,category=?,description=?,price=?,unit=?,quantity_available=?,quantity_unit=?,availability_status=?,image_url=?,pickup_location=?,distance_km=?,harvest_note=?,approval_status=?,flag_reason=?,flagged=?,updated_at=? WHERE crop_id=?`).run(...values,id);if(!r.changes)return res.status(404).json({error:"Crop listing not found."});}
 else db.prepare(`INSERT INTO crops(farmer_id,crop_name,category,description,price,unit,quantity_available,quantity_unit,availability_status,image_url,pickup_location,distance_km,harvest_note,approval_status,flag_reason,flagged,updated_at,crop_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...values.slice(0,16),now,id);
 res.status(req.params.id?200:201).json({crop:mapCrop(db.prepare("SELECT * FROM crops WHERE crop_id=?").get(id))});
}
function remove(req,res){const r=db.prepare("UPDATE crops SET approval_status='removed',updated_at=CURRENT_TIMESTAMP WHERE crop_id=? AND approval_status<>'removed'").run(req.params.id);if(!r.changes)return res.status(404).json({error:"Crop listing not found."});res.json({success:true,id:req.params.id});}
function listAll(){return getCrops();}
module.exports={list,show,save,remove,buildFilter,listAll};
