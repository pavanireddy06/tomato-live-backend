import crypto from "node:crypto";
import express from "express";

const router = express.Router();
const orders = new Map();
const riders = new Map();
const idempotency = new Map();
const offers = new Map();
const valid = ["PLACED", "ACCEPTED", "READY", "PICKED_UP", "DELIVERED"];
const auth = (role) => (req, res, next) => {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  const actor = [...actors.riders, ...actors.restaurants, ...actors.customers].find((a) => a.token === token);
  if (!actor || (role && actor.role !== role)) return res.status(401).json({ error: "unauthorized", message: "Valid role token required" });
  req.actor = actor; next();
};
const actors = { riders: [], restaurants: [], customers: [] };
const dist = (a,b) => { const dx=(a.lat-b.lat)*111, dy=(a.lng-b.lng)*85; return Math.hypot(dx,dy); };

router.post("/eval/actors", (req,res) => {
  if (process.env.ENABLE_EVAL_HOOKS !== "true") return res.status(404).json({ error:"not_found" });
  for (const key of Object.keys(actors)) actors[key].length = 0;
  const make = (role,n) => Array.from({length:Math.min(Number(n)||0,500)}, (_,i) => {
    const a={id:`${role}-${i+1}`,token:crypto.randomUUID(),role,capacity:Number(req.body.rider_capacity)||2,location:req.body.near||{lat:12.9716,lng:77.5946},updatedAt:Date.now()}; actors[role+"s"].push(a); return {id:a.id,token:a.token,capacity:a.capacity};
  });
  res.json({riders:make("rider",req.body.riders),restaurants:make("restaurant",req.body.restaurants),customers:make("customer",req.body.customers)});
});
router.post("/orders", auth("customer"), (req,res) => {
  const key=req.get("Idempotency-Key"); if (!key) return res.status(400).json({error:"validation_error",message:"Idempotency-Key required"});
  if(idempotency.has(key)) return res.status(200).json(idempotency.get(key));
  const {restaurant_id, items=[], total, location}=req.body;
  if(!restaurant_id||!Array.isArray(items)||!items.length||!Number.isFinite(Number(total))||!location) return res.status(400).json({error:"validation_error",message:"restaurant_id, items, total and location are required"});
  const order={id:crypto.randomUUID(),customer_id:req.actor.id,restaurant_id,items,total:Number(total),location,status:"PLACED",created_at:new Date().toISOString()}; orders.set(order.id,order); idempotency.set(key,order); res.status(201).json(order);
});
router.post("/orders/:id/status", auth(), (req,res)=>{
  const o=orders.get(req.params.id); if(!o)return res.status(404).json({error:"not_found"});
  const {status}=req.body; const allowed={PLACED:["ACCEPTED","CANCELLED"],ACCEPTED:["READY","CANCELLED"],READY:["PICKED_UP","CANCELLED"],PICKED_UP:["DELIVERED"],DELIVERED:[],CANCELLED:[]};
  if(req.actor.role!=="restaurant"&&req.actor.role!=="admin")return res.status(403).json({error:"forbidden"});
  if(!allowed[o.status]?.includes(status))return res.status(409).json({error:"invalid_transition",message:`Cannot move ${o.status} to ${status}`});
  o.status=status; if(status==="READY") dispatch(o); res.json(o);
});
function dispatch(o){ const rider=[...actors.riders].filter(r=>Date.now()-r.updatedAt<60000&&r.capacity>0).sort((a,b)=>dist(a.location,o.location)-dist(b.location,o.location))[0]; if(rider){const offer={offer_id:crypto.randomUUID(),order_id:o.id,rider_id:rider.id,expires_at:Date.now()+30000};offers.set(offer.offer_id,offer);o.offer=offer;} }
router.get("/riders/:id/offers",auth("rider"),(req,res)=>res.json({offers:[...offers.values()].filter(o=>o.rider_id===req.actor.id).map(({offer_id,order_id})=>({offer_id,order_id}))}));
router.post("/riders/:id/offers/:offerId/accept",auth("rider"),(req,res)=>{const of=offers.get(req.params.offerId);if(!of||of.rider_id!==req.actor.id||Date.now()>of.expires_at)return res.status(409).json({error:"offer_expired"});const o=orders.get(of.order_id);if(o.status!=="READY"||o.rider_id)return res.status(409).json({error:"already_assigned"});o.rider_id=req.actor.id;offers.delete(of.offer_id);res.json(o);});
router.post("/riders/:id/location",auth("rider"),(req,res)=>{const {lat,lng}=req.body;if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return res.status(400).json({error:"validation_error"});req.actor.location={lat,lng};req.actor.updatedAt=Date.now();res.json({ok:true});});
router.get("/orders/:id",auth(),(req,res)=>{const o=orders.get(req.params.id);if(!o)return res.status(404).json({error:"not_found"});res.json(o);});
router.get("/orders/:id/track",auth(),(req,res)=>{const o=orders.get(req.params.id);if(!o)return res.status(404).json({error:"not_found"});res.setHeader("Content-Type","text/event-stream");res.setHeader("Cache-Control","no-cache");res.write(`event: order\\ndata: ${JSON.stringify(o)}\\n\\n`);res.end();});
router.post("/payments/webhook",express.raw({type:"application/json"}),(req,res)=>{const secret=process.env.WEBHOOK_SECRET||"whsec_aiopen_r2_test", header=req.get("X-Signature")||"", match=header.match(/^t=(\\d+),v1=([a-f0-9]+)$/);if(!match)return res.status(401).json({error:"invalid_signature"});const expected=crypto.createHmac("sha256",secret).update(`${match[1]}.`).update(req.body).digest("hex");if(Math.abs(Date.now()/1000-Number(match[1]))>300||!crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(match[2])))return res.status(401).json({error:"invalid_signature"});let event;try{event=JSON.parse(req.body.toString());}catch{return res.status(400).json({error:"invalid_json"});}if(event.type==="payment.succeeded"){const o=orders.get(event.data?.order_id);if(o)o.payment_status="paid";}res.json({received:true});});
router.post("/support/ask",auth("customer"),(req,res)=>{const q=String(req.body.question||"").toLowerCase(),o=[...orders.values()].find(x=>x.id===req.body.order_id&&x.customer_id===req.actor.id);if(!o)return res.status(404).json({error:"order_not_found"});res.json({answer:q.includes("late")?`Order ${o.id} is ${o.status}. Delay reason: ${o.status==="DELIVERED"?"none":"preparation or rider dispatch in progress"}.`:`Order ${o.id} is currently ${o.status}.`,order_id:o.id,status:o.status});});
export default router;
