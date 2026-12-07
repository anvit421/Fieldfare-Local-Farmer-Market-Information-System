const crypto = require("node:crypto");
const { db } = require("../config/database");
const { getUsers, getUser, getCrops } = require("./helpers");

function list(req,res){res.json({users:getUsers({role:req.query.role})});}
function show(req,res){const user=getUser(req.params.id);if(!user||(req.baseUrl.endsWith("/farmers")&&user.role!=="farmer"))return res.status(404).json({error:"User not found."});res.json({user});}
function save(req,res){
  const b=req.body,id=req.params.id||b.id||`user_${crypto.randomUUID()}`,now=new Date().toISOString();
  const fruitsFarmerId=String(b.fruitsFarmerId||"").replace(/\s+/g,"").toUpperCase()||null;
  const run=db.transaction(()=>{
    const old=db.prepare("SELECT user_id FROM users WHERE user_id=?").get(id);
    if(req.params.id&&!old)return false;
    if(old) db.prepare("UPDATE users SET name=?,phone_number=?,preferred_language=?,location=? WHERE user_id=?").run(b.name.trim(),b.phone||null,b.preferredLanguage||"en",b.location||null,id);
    else db.prepare("INSERT INTO users(user_id,name,phone_number,role,preferred_language,location,created_at) VALUES(?,?,?,?,?,?,?)").run(id,b.name.trim(),b.phone||null,b.role,b.preferredLanguage||"en",b.location||null,now);
    if(b.role==="farmer"){
      const existing=db.prepare("SELECT farmer_id FROM farmer_profiles WHERE user_id=?").get(id),farmerId=existing?.farmer_id||id;
      if(existing) db.prepare("UPDATE farmer_profiles SET village=?,district=?,state=?,farm_location=?,fruits_farmer_id=? WHERE farmer_id=?").run(b.village||"",b.district||"",b.state||"",b.location||"",fruitsFarmerId,farmerId);
      else db.prepare("INSERT INTO farmer_profiles(farmer_id,user_id,village,district,state,farm_location,verification_status,fruits_farmer_id) VALUES(?,?,?,?,?,?,?,?)").run(farmerId,id,b.village||"",b.district||"",b.state||"",b.location||"",b.verificationStatus||"pending",fruitsFarmerId);
    }
    return true;
  });
  if(!run())return res.status(404).json({error:"User not found."});
  res.status(req.params.id?200:201).json({user:getUser(id)});
}
function farmerList(req,res){res.json({farmers:getUsers({role:"farmer"})});}
function farmerCrops(req,res){const farmer=getUser(req.params.id);if(!farmer||farmer.role!=="farmer")return res.status(404).json({error:"Farmer not found."});res.json({crops:getCrops().filter(c=>c.farmerId===req.params.id)});}
module.exports={list,show,save,farmerList,farmerCrops};
