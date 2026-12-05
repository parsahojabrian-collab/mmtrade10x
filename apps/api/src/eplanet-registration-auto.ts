import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { eplanetVerifyOwnership } from './eplanet-member-check.js';

const CONFIG='/root/.config/mmtrade/eplanet-registration-mail.json';
const MAILER='/root/MMTRADE_STAGE1_AUTO/mail.py';
const OTP='EPLANET_REG_AUTO_OTP_', LIMIT='EPLANET_REG_AUTO_LIMIT_', OWNER='EPLANET_REG_AUTO_OWNER_', ID='EPLANET_DEPOSIT_R1_IDENTITY_';
const STORE='EPLANET_ONBOARDING_V1', LOCK='EPLANET_REG_AUTO_LOCK';
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const emailValid=(s:unknown):s is string=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const minute=60000, ttl=10*minute;
function cfg(){
 const s=lstatSync(CONFIG);
 if(!s.isFile()||s.uid!==0||(s.mode&0o077)!==0)throw Error('MAIL_CONFIG_PERMISSIONS');
 const v=JSON.parse(readFileSync(CONFIG,'utf8'));
 if(v.enabled!==true||typeof v.otpSecret!=='string'||!/^[0-9a-f]{64}$/u.test(v.otpSecret))throw Error('MAIL_CONFIG_INVALID');
 return v;
}
function digest(secret:string,userId:string,nonce:string,code:string){return createHmac('sha256',secret).update(JSON.stringify([userId,nonce,code])).digest('hex');}
function equal(a:unknown,b:string){return typeof a==='string'&&/^[0-9a-f]{64}$/.test(a)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));}
async function get(tx:any,key:string){return (await tx.systemSetting.findUnique({where:{key},select:{value:true}}))?.value??null;}
async function put(tx:any,key:string,value:any){await tx.systemSetting.upsert({where:{key},create:{key,value},update:{value}});}
function sendMail(email:string,code:string):Promise<void>{
 return new Promise((resolve,reject)=>{
  const p=spawn('python3',[MAILER,'send'],{stdio:['pipe','ignore','ignore']});
  const timer=setTimeout(()=>{p.kill('SIGKILL');reject(Error('MAIL_TIMEOUT'));},20000);
  p.once('error',()=>{clearTimeout(timer);reject(Error('MAIL_FAILED'));});
  p.stdin.on('error',()=>{});
  p.once('close',c=>{clearTimeout(timer);c===0?resolve():reject(Error('MAIL_FAILED'));});
  p.stdin.end(JSON.stringify({email,code}));
 });
}
type Result={status:number,body:Record<string,unknown>};
const fail=(status:number,error:string):Result=>({status,body:{error}});
const ok=(body:Record<string,unknown>):Result=>({status:200,body:{ok:true,...body}});
export function createRegistrationAuto(deps:any){
 const {prisma,miniUser,eplanetSerialize}=deps;
 const getConfig=deps.getConfig??cfg, deliver=deps.deliver??sendMail, broker=deps.broker??eplanetVerifyOwnership;
 const clock:()=>number=deps.clock??Date.now;
 const codeGenerator:()=>string=deps.codeGenerator??(()=>String(randomInt(0,1000000)).padStart(6,'0'));
 // Shared DB lock + existing API serialization, with no external I/O inside transaction.
 const locked=(fn:(tx:any)=>Promise<Result>)=>eplanetSerialize(()=>prisma.$transaction(async(tx:any)=>{
  await put(tx,LOCK,{version:1});return fn(tx);
 },{timeout:15000}));
 async function start(userId:string,accountId:string,rawEmail:string):Promise<Result>{
  const email=String(rawEmail??'').trim().toLowerCase();accountId=String(accountId??'').trim();
  if(!emailValid(email)||!accountId||accountId.length>100)return fail(400,'invalid_registration');
  let conf:any;try{conf=getConfig()}catch{return fail(503,'registration_mail_unavailable')}
  const now=clock(),nonce=randomBytes(24).toString('hex'),code=codeGenerator();
  const r:Result=await locked(async tx=>{
   const user=await tx.user.findUnique({where:{id:userId},select:{eplanetWorkflow:true}});
   if(!user)return fail(404,'user_not_found');
   if(user.eplanetWorkflow?.accountCreated)return fail(409,'step_not_available');
   const old=await get(tx,OTP+userId);
   if(old&&now-Number(old.createdAt)<minute)return fail(429,'registration_retry_later');
   // Limits survive mail failure and resends. Email is never a lookup result sent to clients.
   const keys=[LIMIT+'U_'+sha(userId),LIMIT+'E_'+sha(email),LIMIT+'GLOBAL'];
   const max=[5,5,250],updates:any[]=[];
   for(let i=0;i<keys.length;i++){
    const prev=await get(tx,keys[i]);
    const fresh=prev&&now>=prev.start&&now-prev.start<24*60*minute;
    const row={start:fresh?prev.start:now,count:fresh?Number(prev.count||0)+1:1};
    if(row.count>max[i])return fail(429,'registration_retry_later');
    updates.push(row);
   }
   for(let i=0;i<keys.length;i++)await put(tx,keys[i],updates[i]);
   await put(tx,OTP+userId,{nonce,email,accountId,digest:digest(conf.otpSecret,userId,nonce,code),createdAt:now,expiresAt:now+ttl,attempts:0,state:'SENDING'});
   return ok({status:'sending'});
  });
  if(r.status!==200)return r;
  let sent=false;try{await deliver(email,code);sent=true}catch{}
  return locked(async tx=>{
   const ch=await get(tx,OTP+userId);
   if(!ch||ch.nonce!==nonce||ch.state!=='SENDING')return fail(409,'registration_restart');
   if(!sent){await put(tx,OTP+userId,{nonce,createdAt:now,state:'FAILED'});return fail(503,'registration_mail_unavailable');}
   await put(tx,OTP+userId,{...ch,state:'SENT'});
   return ok({status:'otp_required',expiresIn:600});
  });
 }
 async function confirm(userId:string,code:string):Promise<Result>{
  if(typeof code!=='string'||!/^\d{6}$/.test(code))return fail(400,'invalid_otp');
  let conf:any;try{conf=getConfig()}catch{return fail(503,'registration_mail_unavailable')}
  const now=clock(),lease=randomBytes(16).toString('hex');
  let claimed:any=null;
  const r:Result=await locked(async tx=>{
   const ch=await get(tx,OTP+userId);
   if(!ch||ch.expiresAt<=now||!['SENT','VERIFIED_EMAIL'].includes(ch.state))return fail(409,'registration_restart');
   if(ch.attempts>=5)return fail(429,'registration_restart');
   if(!equal(ch.digest,digest(conf.otpSecret,userId,ch.nonce,code))){
    await put(tx,OTP+userId,{...ch,attempts:ch.attempts+1});return fail(400,'invalid_otp');
   }
   claimed={...ch,state:'CHECKING',lease};await put(tx,OTP+userId,claimed);return ok({status:'checking'});
  });
  if(r.status!==200||!claimed)return r;
  let verified=false,unavailable=false;
  try{verified=(await broker(claimed.email)).verified===true}catch{unavailable=true}
  return locked(async tx=>{
   const ch=await get(tx,OTP+userId);
   if(!ch||ch.nonce!==claimed.nonce||ch.lease!==lease||ch.state!=='CHECKING'||ch.expiresAt<=clock())return fail(409,'registration_restart');
   if(!verified){
    // Fail closed; a new OTP is required.
    await put(tx,OTP+userId,{nonce:ch.nonce,createdAt:ch.createdAt,state:unavailable?'UNAVAILABLE':'UNCONFIRMED'});
    return fail(unavailable?503:422,unavailable?'registration_broker_unavailable':'registration_partner_unconfirmed');
   }
   const ownerKey=OWNER+sha(ch.email),owner=await get(tx,ownerKey);
   const others=await tx.systemSetting.findMany({where:{key:{startsWith:ID}},select:{key:true,value:true}});
   if((owner&&owner.userId!==userId)||others.some((x:any)=>
     x.key!==ID+userId&&
     x.value?.verified===true&&
     typeof x.value?.email==='string'&&
     x.value.email.trim().toLowerCase()===ch.email
    )){
    await put(tx,OTP+userId,{nonce:ch.nonce,createdAt:ch.createdAt,state:'USED'});return fail(409,'registration_identity_in_use');
   }
   const user=await tx.user.findUnique({where:{id:userId},select:{id:true,eplanetWorkflow:true}});
   if(!user)return fail(404,'user_not_found');
   if(user.eplanetWorkflow?.accountCreated)return fail(409,'step_not_available');
   const existingAccount=await tx.eplanetUserWorkflow.findFirst({
    where:{accountId:ch.accountId,accountCreated:true,userId:{not:userId}},
    select:{userId:true}
   });
   const queued=await get(tx,STORE);
   const accountReserved=Array.isArray(queued?.requests)&&queued.requests.some((item:any)=>
    item.userId!==userId&&item.step==='registration'&&
    String(item.accountId||'').trim()===ch.accountId&&
    ['pending','approved'].includes(item.status)
   );
   if(existingAccount||accountReserved){
    await put(tx,OTP+userId,{nonce:ch.nonce,createdAt:ch.createdAt,state:'USED'});
    return fail(409,'account_id_unavailable');
   }
   await tx.eplanetUserWorkflow.createMany({data:[{userId}],skipDuplicates:true});
   const w=await tx.eplanetUserWorkflow.findUnique({where:{userId}});
   if(!w||w.accountCreated||w.depositCompleted||w.copyConnected||w.challengeParticipant)return fail(409,'step_not_available');
   const changed=await tx.eplanetUserWorkflow.updateMany({where:{userId,version:w.version,accountCreated:false},data:{accountCreated:true,accountId:ch.accountId,version:{increment:1}}});
   if(changed.count!==1)return fail(409,'registration_restart');
   const stamp=new Date(clock()).toISOString();
   await put(tx,ID+userId,{email:ch.email,verified:true,proofRef:'OTP_PARTNER:'+ch.nonce,version:randomBytes(16).toString('hex'),verifiedAt:stamp,accountIdVerified:false});
   await put(tx,ownerKey,{userId,verifiedAt:stamp});
   const stored=await get(tx,STORE);
   const state=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{};
   const requests=Array.isArray(state.requests)?state.requests:[];
   // Resolve only this user's old registration requests; preserve all other steps and requests.
   for(const item of requests){if(item?.userId===userId&&item.step==='registration'&&item.status==='pending'){
    item.status=(!item.brokerEmail||item.brokerEmail.toLowerCase()===ch.email)&&item.accountId===ch.accountId?'approved':'rejected';
    item.decidedAt=stamp;item.decidedBy='SYSTEM_REGISTRATION_OTP';
    if(item.status==='rejected')item.note='Superseded by verified registration';
    else {item.brokerEmail=ch.email;item.brokerCheck={status:'MATCHED',checkedAt:stamp};}
   }}
   await put(tx,STORE,{...state,requests});
   await put(tx,OTP+userId,{nonce:ch.nonce,createdAt:ch.createdAt,state:'USED'});
   await tx.auditLog.create({data:{userId,action:'EPLANET_REGISTRATION_AUTO_APPROVED',entityType:'EplanetUserWorkflow',entityId:w.id,metadata:{source:'EMAIL_OTP_AND_PARTNER',accountIdVerified:false}}});
   return ok({status:'approved',nextStep:'deposit'});
  });
 }
 async function sendResult(reply:any,promise:Promise<Result>){try{const r=await promise;return reply.code(r.status).send(r.body)}catch{return reply.code(503).send({error:'registration_temporarily_unavailable'})}}
 return {start,confirm,submit:(reply:any,userId:string,accountId:string,email:string)=>sendResult(reply,start(userId,accountId,email)),register(app:any){
  app.post('/miniapp/eplanet/registration/confirm',async(request:any,reply:any)=>{
   reply.header('Cache-Control','no-store');
   const b=request.body;
   if(!b||typeof b!=='object'||Object.keys(b).sort().join(',')!=='code,initData'||typeof b.initData!=='string'||!b.initData||b.initData.length>10000||typeof b.code!=='string')return reply.code(400).send({error:'invalid_request'});
   const user=await miniUser(b.initData,false);
   if('code'in user)return reply.code(user.code).send({error:user.error});
   return sendResult(reply,confirm(user.id,b.code));
  });
 }};
}
