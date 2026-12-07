require("dotenv").config({path:require("node:path").join(__dirname,".env")});
const path=require("node:path");
const express=require("express");
const {db,initializeSchema}=require("./config/database");
const seedDatabase=require("./config/seedDatabase");
const uploadDirectory=process.env.VERCEL?path.join("/tmp","fieldfare","uploads"):path.join(__dirname,"uploads");
require("node:fs").mkdirSync(uploadDirectory,{recursive:true});
const {getStats}=require("./controllers/helpers");
const market=require("./controllers/marketController");
const app=express(),projectRoot=path.join(__dirname,".."),port=Number(process.env.PORT||5000);
app.use(express.json({limit:"1mb"}));
app.use(express.urlencoded({extended:true,limit:"1mb"}));
app.use("/assets",express.static(path.join(projectRoot,"assets"),{maxAge:"1d"}));
app.use("/css",express.static(path.join(projectRoot,"css"),{maxAge:"1d"}));
app.use("/js",express.static(path.join(projectRoot,"js"),{maxAge:"1d"}));
app.use("/uploads",express.static(uploadDirectory,{maxAge:"1d"}));
app.use("/api/uploads",express.static(uploadDirectory,{maxAge:"1d"}));
app.get("/",(req,res)=>res.sendFile(path.join(projectRoot,"index.html")));
app.get("/api/health",(req,res)=>res.json({status:"ok",database:"connected"}));
app.get("/api/bootstrap",market.bootstrap);
app.use("/api/users",require("./routes/userRoutes"));
app.use("/api/farmers",require("./routes/farmerRoutes"));
app.use("/api/crops",require("./routes/cropRoutes"));
app.use("/api/orders",require("./routes/orderRoutes"));
app.use("/api/admin",require("./routes/adminRoutes"));
app.use("/api/uploads",require("./routes/uploadRoutes"));
app.get("/api/market-info",market.show);
app.put("/api/market-info",
 require("express-validator").body("region").trim().isLength({min:1,max:160}),
 require("express-validator").body("radiusKm").isInt({min:1,max:100}),
 require("./middleware/validateRequest"),market.update);
app.post("/api/contacts",require("./routes/asyncRoute")(market.createContact));
app.use("/api",(req,res)=>res.status(404).json({error:"API route not found."}));
app.use((error,req,res,next)=>{
 if(res.headersSent)return next(error);
 if(error.code==="SQLITE_CONSTRAINT_UNIQUE")return res.status(409).json({error:error.message.includes("idx_farmer_fruits_id_unique")?"That FRUITS Farmer ID is already linked to another account.":"A record with those details already exists."});
 if(error.code==="SQLITE_CONSTRAINT_FOREIGNKEY")return res.status(400).json({error:"The selected farmer or related record does not exist."});
 if(error.code?.startsWith("SQLITE_CONSTRAINT"))return res.status(400).json({error:"The submitted values do not meet the data rules."});
 if(error.code==="LIMIT_FILE_SIZE")return res.status(400).json({error:"Images must be 5 MB or smaller."});
 if(error.code?.startsWith("LIMIT_"))return res.status(400).json({error:"The uploaded image is invalid or too large."});
 const status=error.status||500;if(status>=500)console.error(error);
 res.status(status).json({error:status>=500?"The server could not complete that request.":error.message});
});
let initialized=false;
function initialize(){if(initialized)return;initializeSchema();seedDatabase();initialized=true;}
function start(){initialize();return app.listen(port,()=>console.log(`Fieldfare is available at http://localhost:${port}`));}
if(require.main===module){
 try{
  const server=start();
  for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>server.close(()=>{db.pragma("wal_checkpoint(TRUNCATE)");db.close();}));
 }catch(error){console.error("Unable to start Fieldfare.");console.error(error.message);process.exitCode=1;}
}
module.exports={app,start,initialize};
