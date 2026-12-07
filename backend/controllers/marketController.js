const {db}=require("../config/database");
const {getUsers,getCrops,getPlaceholders,getMarketInfo,getStats}=require("./helpers");
function bootstrap(req,res){res.json({users:getUsers(),crops:getCrops({includeRemoved:true}),placeholders:getPlaceholders(),marketInfo:getMarketInfo(),stats:getStats()});}
function show(req,res){res.json({marketInfo:getMarketInfo()});}
function update(req,res){const {region,radiusKm,notice}=req.body;db.prepare("INSERT INTO market_settings(setting_id,region,radius_km,notice) VALUES(1,?,?,?) ON CONFLICT(setting_id) DO UPDATE SET region=excluded.region,radius_km=excluded.radius_km,notice=excluded.notice,updated_at=CURRENT_TIMESTAMP").run(region.trim(),Number(radiusKm),notice||"");res.json({marketInfo:getMarketInfo()});}
function createContact(req,res){const {consumerName,consumerPhone,cropId,message}=req.body;const r=db.prepare("INSERT INTO enquiries(crop_id,consumer_name,consumer_phone,message) VALUES(?,?,?,?)").run(cropId||null,consumerName||"",consumerPhone||"",message||"");res.status(201).json({contactId:Number(r.lastInsertRowid)});}
module.exports={bootstrap,show,update,createContact};
