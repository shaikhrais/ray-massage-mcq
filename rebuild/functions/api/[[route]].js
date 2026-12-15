import {bank} from '../../lib/bank.js';
const json=(o,status=200,headers={})=>Response.json(o,{status,headers:{'Cache-Control':'no-store',...headers}});
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const hash=async v=>hex(await crypto.subtle.digest('SHA-256',enc.encode(v)));
async function password(p,s){const key=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(s),iterations:100000,hash:'SHA-256'},key,256))}
const cookie=(t,max=86400)=>'ray_session='+t+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+max;
export async function onRequest({request,env,params}){
const db=env.DB;if(!db)return json({error:'Database not configured'},503);
const route=(params.route||[]).join('/'),method=request.method;
try{
if(method==='POST'&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Invalid origin'},403);
const data=method==='POST'?await request.json():{};
const raw=request.headers.get('Cookie')?.match(/(?:^|;\s*)ray_session=([^;]+)/)?.[1];
const user=raw?await db.prepare('SELECT u.id,u.email,u.name,u.role,u.class_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?').bind(await hash(raw),Date.now()).first():null;
if(route==='register'&&method==='POST'){
const email=String(data.email||'').trim().toLowerCase(),name=String(data.name||'').trim(),p=String(data.password||'');
if(!email.includes('@')||!name||p.length<12||p.length>128)return json({error:'Name, email and password of at least 12 characters required'},400);
const cls=await db.prepare('SELECT id FROM classes WHERE code=?').bind(String(data.code||'').trim().toUpperCase()).first();
if(!cls)return json({error:'Invalid class code'},400);
const salt=random();await db.prepare('INSERT INTO users(id,email,name,role,salt,password_hash,class_id) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),email,name,'student',salt,await password(p,salt),cls.id).run();return json({ok:true},201);
}
if(route==='login'&&method==='POST'){const u=await db.prepare('SELECT * FROM users WHERE email=? AND role=?').bind(String(data.email||'').trim().toLowerCase(),String(data.role||'')).first();if(!u||await password(String(data.password||''),u.salt)!==u.password_hash)return json({error:'Invalid login'},401);const t=random();await db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await hash(t),u.id,Date.now()+86400000).run();return json({ok:true},200,{'Set-Cookie':cookie(t)});}
if(!user)return json({error:'Sign in required'},401);
if(route==='me'&&method==='GET')return json(user);
if(route==='logout'&&method==='POST'){await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hash(raw)).run();return json({ok:true},200,{'Set-Cookie':cookie('',0)});}
if(route==='classes'&&method==='GET'&&user.role==='teacher')return json((await db.prepare('SELECT * FROM classes WHERE teacher_id=?').bind(user.id).all()).results);
if(route==='classes'&&method==='POST'&&user.role==='teacher'){const id=crypto.randomUUID(),code=random().slice(0,10).toUpperCase();await db.prepare('INSERT INTO classes VALUES(?,?,?,?)').bind(id,user.id,String(data.name||'New class').slice(0,100),code).run();return json({id,code},201);}
if(route==='questions'&&method==='GET')return json(bank.map(({a,explanation,references,...q})=>q));
if(route==='submit'&&method==='POST'&&user.role==='student'){const set=Number(data.set),qs=bank.filter(q=>set?q.set===set:q.set!==5);if(!qs.length||!Array.isArray(data.answers)||data.answers.length!==qs.length||!data.answers.every(x=>x===null||['A','B','C','D'].includes(x)))return json({error:'Invalid answers'},400);const score=qs.filter((q,i)=>q.a===data.answers[i]).length;await db.prepare('INSERT INTO submissions(id,user_id,exam,answers,score,total,elapsed) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,set===5?'RMT Practice Paper 150':set?'CMTO Set '+set:'CMTO All 102',JSON.stringify(data.answers),score,qs.length,Math.max(0,Math.min(86400,Number(data.elapsed)||0))).run();return json({score,total:qs.length});}
if(route==='submissions'&&method==='GET'){const sql=user.role==='teacher'?'SELECT s.*,u.name FROM submissions s JOIN users u ON u.id=s.user_id JOIN classes c ON c.id=u.class_id WHERE c.teacher_id=? ORDER BY s.created DESC':'SELECT * FROM submissions WHERE user_id=? ORDER BY created DESC';return json((await db.prepare(sql).bind(user.id).all()).results);}
if(route==='materials'&&method==='GET'){const sql=user.role==='teacher'?'SELECT * FROM materials WHERE teacher_id=?':'SELECT m.* FROM materials m JOIN classes c ON c.teacher_id=m.teacher_id WHERE c.id=?';return json((await db.prepare(sql).bind(user.role==='teacher'?user.id:user.class_id).all()).results);}
if(route==='materials'&&method==='POST'&&user.role==='teacher'){const url=new URL(data.url);if(url.protocol!=='https:')return json({error:'HTTPS URL required'},400);await db.prepare('INSERT INTO materials VALUES(?,?,?,?)').bind(crypto.randomUUID(),user.id,String(data.title||'Study material').slice(0,120),url.href).run();return json({ok:true},201);}
return json({error:'Not found'},404);
}catch(e){return json({error:'Request could not be completed'},400)}
}
