const {db}=require("../config/database");
const {getStats,getUsers,getCrops,getUser,mapCrop}=require("./helpers");
const {issueToken,revokeToken}=require("../middleware/adminAuth");
function login(req,res){
 const suppliedUser=Buffer.from(String(req.body.userId||""));
 const suppliedPassword=Buffer.from(String(req.body.password||""));
 const expectedUser=Buffer.from(process.env.ADMIN_USER||"admin");
 const expectedPassword=Buffer.from(process.env.ADMIN_PASSWORD||"pass");
 const userMatches=suppliedUser.length===expectedUser.length&&require("node:crypto").timingSafeEqual(suppliedUser,expectedUser);
 const passwordMatches=suppliedPassword.length===expectedPassword.length&&require("node:crypto").timingSafeEqual(suppliedPassword,expectedPassword);
 if(!userMatches||!passwordMatches)return res.status(401).json({error:"The user ID or password is incorrect."});
 res.json({token:issueToken(),admin:{id:"system_admin",name:"Administrator",role:"admin"}});
}
function logout(req,res){revokeToken(req.adminToken);res.json({success:true});}
function session(req,res){res.json({admin:{id:"system_admin",name:"Administrator",role:"admin"}});}
function dashboard(req,res){res.json({stats:getStats()});}
function farmers(req,res){res.json({farmers:getUsers({role:"farmer"})});}
function crops(req,res){res.json({crops:getCrops({includeRemoved:true})});}
function updateFarmerStatus(req,res){const status=req.path.endsWith("/approve")?"verified":"rejected";const r=db.prepare("UPDATE farmer_profiles SET verification_status=? WHERE farmer_id=?").run(status,req.params.id);if(!r.changes)return res.status(404).json({error:"Farmer not found."});res.json({farmer:getUser(req.params.id)});}
function updateCropStatus(req,res){const status=req.path.endsWith("/approve")?"approved":"rejected";const r=db.prepare("UPDATE crops SET approval_status=?,flagged=0,flag_reason=NULL,updated_at=CURRENT_TIMESTAMP WHERE crop_id=? AND approval_status<>'removed'").run(status,req.params.id);if(!r.changes)return res.status(404).json({error:"Crop listing not found."});res.json({crop:mapCrop(db.prepare("SELECT * FROM crops WHERE crop_id=?").get(req.params.id))});}
module.exports={login,logout,session,dashboard,farmers,crops,updateFarmerStatus,updateCropStatus};
