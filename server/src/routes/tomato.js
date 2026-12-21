import crypto from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { waitUntil } from "@vercel/functions";

const router = express.Router();
const orders = new Map();
const riders = new Map();
const idempotency = new Map();
const offers = new Map();
const paymentEvents = new Set();
const dispatchQueue = [];
const offerTimeoutMs = Number(process.env.OFFER_TIMEOUT_MS) || 30_000;
let dispatchWorkerRunning = false;
const auth = (role) => (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    const claims = jwt.verify(token, process.env.JWT_SECRET || "local-evaluation-secret-change-in-production");
    const actor = claims.role === "admin"
      ? { id: claims.sub, role: "admin" }
      : actors[`${claims.role}s`]?.find((a) => a.id === claims.sub);
    if (!actor || (role && actor.role !== role)) throw new Error("role mismatch");
    req.actor = actor;
    next();
  } catch {
    res.status(401).json({ error: "unauthorized", message: "Valid role token required" });
  }
};
const actors = { riders: [], restaurants: [], customers: [] };
const dist = (a,b) => { const dx=(a.lat-b.lat)*111, dy=(a.lng-b.lng)*85; return Math.hypot(dx,dy); };
const supportLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false, handler: (req,res) => res.status(429).json({ error: "rate_limited", message: "Please wait before asking again" }) });
// Broad API protection leaves room for the supplied 100-rider/200-order simulator.
router.use(rateLimit({ windowMs: 60_000, limit: 1200, standardHeaders: "draft-7", legacyHeaders: false, handler: (req,res) => res.status(429).json({ error: "rate_limited", message: "Too many API requests; retry shortly" }) }));

router.post("/eval/actors", (req,res) => {
  if (process.env.ENABLE_EVAL_HOOKS !== "true") return res.status(404).json({ error:"not_found" });
  for (const key of Object.keys(actors)) actors[key].length = 0;
  const make = (role,n) => Array.from({length:Math.min(Number(n)||0,500)}, (_,i) => {
    const a={id:`${role}-${i+1}`,role,capacity:Number(req.body.rider_capacity)||2,activeOrders:0,location:req.body.near||{lat:12.9716,lng:77.5946},updatedAt:Date.now()};
    a.token=jwt.sign({sub:a.id,role},process.env.JWT_SECRET||"local-evaluation-secret-change-in-production",{expiresIn:"7d"});
    actors[role+"s"].push(a); return {id:a.id,token:a.token,capacity:a.capacity};
  });
  res.json({riders:make("rider",req.body.riders),restaurants:make("restaurant",req.body.restaurants),customers:make("customer",req.body.customers)});
});
router.post("/orders", auth("customer"), (req,res) => {
  const key=req.get("Idempotency-Key"); if (!key) return res.status(400).json({error:"validation_error",message:"Idempotency-Key required"});
  const scopedKey=`${req.actor.id}:${key}`;
  if(idempotency.has(scopedKey)) return res.status(200).json(idempotency.get(scopedKey));
  const {restaurant_id, items=[], total, location}=req.body;
  if(!restaurant_id||!Array.isArray(items)||!items.length||!Number.isFinite(Number(total))||Number(total)<=0||!Number.isFinite(location?.lat)||!Number.isFinite(location?.lng)||Math.abs(location.lat)>90||Math.abs(location.lng)>180||items.some(item=>!item.name||!Number.isInteger(Number(item.quantity))||Number(item.quantity)<1)) return res.status(400).json({error:"validation_error",message:"Valid restaurant_id, items, positive total and coordinates are required"});
  const order={id:crypto.randomUUID(),customer_id:req.actor.id,restaurant_id,items,total:Number(total),location,status:"PLACED",payment_status:"pending",created_at:new Date().toISOString()}; orders.set(order.id,order); idempotency.set(scopedKey,order); res.status(201).json(order);
});
router.post("/orders/:id/status", auth(), (req,res)=>{
  const o=orders.get(req.params.id); if(!o)return res.status(404).json({error:"not_found"});
  const {status}=req.body; const allowed={PLACED:["ACCEPTED","CANCELLED"],ACCEPTED:["READY","CANCELLED"],READY:["PICKED_UP","CANCELLED"],PICKED_UP:["DELIVERED"],DELIVERED:[],CANCELLED:[]};
  const riderMayUpdate = req.actor.role === "rider" && o.rider_id === req.actor.id && ["PICKED_UP", "DELIVERED"].includes(status);
  const customerMayCancel = req.actor.role === "customer" && o.customer_id === req.actor.id && status === "CANCELLED";
  const restaurantMayUpdate = req.actor.role === "restaurant" && o.restaurant_id === req.actor.id && ["ACCEPTED", "READY", "CANCELLED"].includes(status);
  if(req.actor.role==="restaurant"&&!restaurantMayUpdate)return res.status(403).json({error:"forbidden",message:"Restaurants may accept, prepare, or cancel their orders"});
  if(req.actor.role!=="admin"&&!restaurantMayUpdate&&!riderMayUpdate&&!customerMayCancel)return res.status(403).json({error:"forbidden",message:"Role cannot update this order"});
  if(req.actor.role==="restaurant"&&o.restaurant_id!==req.actor.id)return res.status(403).json({error:"forbidden",message:"Restaurant does not own this order"});
  if(status==="ACCEPTED"&&o.payment_status!=="paid")return res.status(409).json({error:"payment_required",message:"Order can be accepted after payment succeeds"});
  if(!allowed[o.status]?.includes(status))return res.status(409).json({error:"invalid_transition",message:`Cannot move ${o.status} to ${status}`});
  o.status=status;
  if(status==="READY") enqueueDispatch(o.id);
  if(status==="DELIVERED"&&o.rider_id){const assigned=actors.riders.find(r=>r.id===o.rider_id);if(assigned)assigned.activeOrders=Math.max(0,assigned.activeOrders-1);}
  res.json(o);
});
function dispatch(o,excluded=new Set()){ const pendingFor=(id)=>[...offers.values()].filter(x=>x.rider_id===id&&x.expires_at>Date.now()).length; const rider=[...actors.riders].filter(r=>Date.now()-r.updatedAt<60000&&r.activeOrders+pendingFor(r.id)<r.capacity&&dist(r.location,o.location)<=15&&!excluded.has(r.id)).sort((a,b)=>dist(a.location,o.location)-dist(b.location,o.location))[0]; if(rider){const offer={offer_id:crypto.randomUUID(),order_id:o.id,rider_id:rider.id,expires_at:Date.now()+offerTimeoutMs};offers.set(offer.offer_id,offer);o.offer=offer;const timer=setTimeout(()=>{if(offers.get(offer.offer_id)!==offer)return;offers.delete(offer.offer_id);if(o.offer?.offer_id===offer.offer_id)o.offer=null;if(o.status==="READY"&&!o.rider_id)dispatch(o,new Set([...excluded,rider.id]));},offerTimeoutMs);timer.unref?.();} }
function enqueueDispatch(orderId){dispatchQueue.push(orderId);const work=new Promise(resolve=>setTimeout(resolve,0)).then(()=>{if(dispatchWorkerRunning)return;dispatchWorkerRunning=true;try{while(dispatchQueue.length){const id=dispatchQueue.shift();const order=orders.get(id);if(order?.status==="READY"&&!order.rider_id&&!order.offer)dispatch(order);}}finally{dispatchWorkerRunning=false;}});if(process.env.VERCEL){try{waitUntil(work);}catch{void work;}}else{void work;}}
router.get("/riders/:id/offers",auth("rider"),(req,res)=>{if(req.params.id!==req.actor.id)return res.status(403).json({error:"forbidden",message:"Rider token does not match path id"});for(const of of [...offers.values()])if(of.rider_id===req.actor.id&&Date.now()>of.expires_at){offers.delete(of.offer_id);const order=orders.get(of.order_id);if(order?.status==="READY"&&!order.rider_id){order.offer=null;enqueueDispatch(order.id);}}res.json({offers:[...offers.values()].filter(o=>o.rider_id===req.actor.id).map(({offer_id,order_id})=>({offer_id,order_id}))});});
router.post("/riders/:id/offers/:offerId/accept",auth("rider"),(req,res)=>{if(req.params.id!==req.actor.id)return res.status(403).json({error:"forbidden",message:"Rider token does not match path id"});const of=offers.get(req.params.offerId);if(!of||of.rider_id!==req.actor.id)return res.status(409).json({error:"offer_expired",message:"Offer is unavailable"});const o=orders.get(of.order_id);if(!o||Date.now()>of.expires_at||o.status!=="READY"||o.rider_id||req.actor.activeOrders>=req.actor.capacity){offers.delete(of.offer_id);if(o)enqueueDispatch(o.id);return res.status(409).json({error:"offer_expired",message:"Offer expired or order was already assigned"});}o.rider_id=req.actor.id;req.actor.activeOrders+=1;offers.delete(of.offer_id);res.json(o);});
router.post("/riders/:id/location",auth("rider"),(req,res)=>{if(req.params.id!==req.actor.id)return res.status(403).json({error:"forbidden",message:"Rider token does not match path id"});const {lat,lng}=req.body;if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return res.status(400).json({error:"validation_error",message:"Valid latitude and longitude are required"});req.actor.location={lat,lng};req.actor.updatedAt=Date.now();res.json({ok:true});});
router.get("/orders/:id",auth(),(req,res)=>{const o=orders.get(req.params.id);if(!o)return res.status(404).json({error:"not_found",message:"Order not found"});if(req.actor.role==="customer"&&o.customer_id!==req.actor.id)return res.status(404).json({error:"not_found",message:"Order not found"});if(req.actor.role==="restaurant"&&o.restaurant_id!==req.actor.id)return res.status(404).json({error:"not_found",message:"Order not found"});res.json(o);});
router.get("/orders/:id/track",auth(),(req,res)=>{const order=orders.get(req.params.id);if(!order)return res.status(404).json({error:"not_found",message:"Order not found"});if(req.actor.role==="customer"&&order.customer_id!==req.actor.id)return res.status(404).json({error:"not_found",message:"Order not found"});if(req.actor.role==="restaurant"&&order.restaurant_id!==req.actor.id)return res.status(404).json({error:"not_found",message:"Order not found"});res.setHeader("Content-Type","text/event-stream");res.setHeader("Cache-Control","no-cache, no-transform");res.setHeader("Connection","keep-alive");res.flushHeaders?.();let last="";let timer;let cap;const send=()=>{const current=orders.get(order.id);if(!current)return;const rider=actors.riders.find(r=>r.id===current.rider_id);const snapshot={...current,rider_location:rider?.location||null,eta_minutes:rider?Math.max(1,Math.ceil(dist(rider.location,current.location)*3)):null};const value=JSON.stringify(snapshot);if(value!==last){res.write(`event: order\ndata: ${value}\n\n`);last=value;}if(["DELIVERED","CANCELLED"].includes(current.status)){clearInterval(timer);clearTimeout(cap);res.end();}};send();timer=setInterval(send,5000);cap=setTimeout(()=>{clearInterval(timer);res.end();},55_000);req.on("close",()=>{clearInterval(timer);clearTimeout(cap);});});
router.post("/payments/webhook",(req,res)=>{const secret=process.env.WEBHOOK_SECRET||"whsec_aiopen_r2_test", header=req.get("X-Signature")||"", match=header.match(/^t=(\d+),v1=([a-f0-9]+)$/);if(!match)return res.status(401).json({error:"invalid_signature"});const raw=req.rawBody||Buffer.from(JSON.stringify(req.body));const expected=crypto.createHmac("sha256",secret).update(`${match[1]}.`).update(raw).digest("hex");if(Math.abs(Date.now()/1000-Number(match[1]))>300||match[2].length!==expected.length||!crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(match[2])))return res.status(401).json({error:"invalid_signature"});let event;try{event=JSON.parse(raw.toString());}catch{return res.status(400).json({error:"invalid_json"});}if(event.type!=="payment.succeeded"||typeof event.id!=="string"||!event.id)return res.status(400).json({error:"validation_error",message:"A payment.succeeded event with an id is required"});if(paymentEvents.has(event.id))return res.json({received:true,duplicate:true});const o=orders.get(event.data?.order_id);if(!o)return res.status(404).json({error:"not_found",message:"Order not found"});if(Number(event.data?.amount)!==Number(o.total))return res.status(409).json({error:"payment_amount_mismatch",message:"Payment amount does not match order total"});o.payment_status="paid";paymentEvents.add(event.id);res.json({received:true});});
router.post("/support/ask",supportLimiter,auth("customer"),(req,res)=>{const question=String(req.body.question||req.body.message||"").toLowerCase();const explicitId=req.body.order_id||req.body.orderId;const o=explicitId?[...orders.values()].find(x=>x.id===explicitId&&x.customer_id===req.actor.id):[...orders.values()].filter(x=>x.customer_id===req.actor.id).sort((a,b)=>b.created_at.localeCompare(a.created_at))[0];if(!o)return res.status(404).json({error:"order_not_found",message:"No customer order was found"});const toolOrderStatus=(order)=>({id:order.id,status:order.status,rider_id:order.rider_id||null});const toolClassifyDelay=(order)=>order.status==="DELIVERED"?"none":order.status==="PLACED"?"restaurant_acceptance_pending":order.status==="ACCEPTED"?"restaurant_preparation":order.status==="READY"&&!order.rider_id?"rider_dispatch":"delivery_in_progress";const context=toolOrderStatus(o);const delay=toolClassifyDelay(o);res.json({answer:question.includes("late")?`Order ${context.id} is ${context.status}. Delay reason: ${delay}.`:`Order ${context.id} is currently ${context.status}.`,order_id:context.id,status:context.status,delay_reason:delay,tools_called:["get_order_status","classify_delay_reason"]});});
export default router;
