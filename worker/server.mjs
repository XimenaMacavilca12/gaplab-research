const enc=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
async function derive(password,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:100000},key,256));
}
function equal(a,b){let diff=a.length^b.length;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
let ready;
const schema=[
 'CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,login TEXT UNIQUE,name TEXT,salt TEXT,digest TEXT)',
 'CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER)',
 'CREATE TABLE IF NOT EXISTS attempts(uid INTEGER,rid TEXT,stamp INTEGER,bar INTEGER,guess TEXT,strategy TEXT,start REAL,finish REAL,outcome TEXT,PRIMARY KEY(uid,rid))',
 'CREATE INDEX IF NOT EXISTS recent ON attempts(uid,stamp)',
 'CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY,n INTEGER,until_ms INTEGER)'
];
const cookie=(t,ttl)=>'__Host-gl='+t+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+ttl;
function reply(data,status=200,c){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(c)headers['Set-Cookie']=c;
 return Response.json(data,{status,headers});
}
const fail=(msg,status=400)=>reply({error:msg},status);
async function api(req,db,path){
 if(req.method!=='POST'||req.headers.get('X-GapLab')!=='1'||req.headers.get('Origin')!==new URL(req.url).origin)return fail('Use the GapLab site.',403);
 if(Number(req.headers.get('content-length'))>4096)return fail('Request too large.',413);
 let b;try{b=await req.json()}catch{return fail('Invalid request.')}
 if(!b||typeof b!=='object')return fail('Invalid request.');
 const q=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
 ready??=schema.reduce((prev,s)=>prev.then(()=>q(s).run()),Promise.resolve()).catch(e=>{ready=null;throw e});
 await ready;
 const now=Date.now(), token=await hash((req.headers.get('cookie')||'').match(/(?:^|; *)__Host-gl=([a-f0-9]{64})/)?.[1]||'');
 const session=await q('SELECT users.id,login,name FROM sessions JOIN users ON users.id=sessions.uid WHERE token=? AND expires>?',token,now).first();
 if(path==='logout'){
  await q('DELETE FROM sessions WHERE token=?',token).run();
  return reply({},200,cookie('',0));
 }
 if(path==='me')return reply({user:session});
 if(['register','login','password'].includes(path)){
  const bucket=Math.floor(now/600000);
  const k=await hash((req.headers.get('CF-Connecting-IP')||'local')+':'+bucket);
  const limit=await q('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n',k,now+1200000).first();
  if(limit.n>40)return fail('Too many attempts. Try again in 10 minutes.',429);
  await db.batch([q('DELETE FROM limits WHERE until_ms<?',now),q('DELETE FROM sessions WHERE expires<=?',now)]);
  const login=path==='password'?session?.login:String(b.login||'').trim().toLowerCase();
  if(!login||!/^[a-z0-9_]{3,24}$/.test(login))return fail('Use 3–24 letters, digits or underscores.');
  if(typeof b.password!=='string'||b.password.length<12||b.password.length>128)return fail('Use a password of 12–128 characters.');
  let user=await q('SELECT * FROM users WHERE login=?',login).first();
  if(path==='register'){
   const salt=random(),digest=await derive(b.password,salt);
   user=await q('INSERT OR IGNORE INTO users(login,name,salt,digest) VALUES(?,?,?,?) RETURNING *',login,login,salt,digest).first();
   if(!user)return fail('Choose another username.',409);
  }else{
   const pwd=path==='password'?b.current:b.password;
   if(typeof pwd!=='string'||pwd.length>128)return fail('Check your password.');
   const check=await derive(pwd,user?.salt||random());
   if(!user||!equal(check,user.digest))return fail('Incorrect username or password.',403);
   if(path==='password'){
    if(pwd===b.password)return fail('Choose a different password.');
    const salt=random(),digest=await derive(b.password,salt);
    await db.batch([q('UPDATE users SET salt=?,digest=? WHERE id=? AND digest=?',salt,digest,user.id,user.digest),q('DELETE FROM sessions WHERE uid=?',user.id)]);
    return reply({},200,cookie('',0));
   }
  }
  const id=random();
  await db.batch([q('DELETE FROM sessions WHERE token=?',token),q('INSERT INTO sessions SELECT ?,id,? FROM users WHERE id=? AND digest=?',await hash(id),now+3600000,user.id,user.digest)]);
  return reply({user:{id:user.id,login,name:user.name}},200,cookie(id,3600));
 }
 if(!session)return fail('Sign in again to continue.',401);
 const uid=session.id;
 if(path==='name'){
  if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>30)return fail('Use 1–30 characters.');
  await q('UPDATE users SET name=? WHERE id=?',b.name.trim(),uid).run();return reply({});
 }
 if(path==='save'){
  const p=Object.hasOwn(prices,b.bar)?prices[b.bar]:null;
  if(!Number.isSafeInteger(b.bar)||!p||!['up','down'].includes(b.guess)||typeof b.rid!=='string'||!/^[-a-f0-9]{36}$/.test(b.rid)||typeof b.strategy!=='string'||b.strategy.length>100)return fail('Invalid round.');
  if(b.owner!==uid)return fail('Play a new round with this account.',403);
  const outcome=p[0]===p[1]?'tie':((p[1]>p[0])===(b.guess==='up')?'win':'loss');
  const result=await q('INSERT OR IGNORE INTO attempts VALUES(?,?,?,?,?,?,?,?,?)',uid,b.rid,now,b.bar,b.guess,b.strategy,...p,outcome).run();
  return reply({saved:result.meta.changes===1});
 }
 if(path==='history'){
  const stats=await q("SELECT count(*) total,count(CASE WHEN outcome='win' THEN 1 END) wins,count(CASE WHEN outcome='loss' THEN 1 END) losses FROM attempts WHERE uid=?",uid).first();
  const rows=await q('SELECT * FROM attempts WHERE uid=? ORDER BY stamp DESC LIMIT 20 OFFSET ?',uid,Number.isSafeInteger(b.offset)&&b.offset>=0?b.offset:0).all();
  return reply({stats,rows:rows.results});
 }
 if(path==='round'){
  const row=await q('SELECT * FROM attempts WHERE uid=? AND rid=?',uid,String(b.rid)).first();
  return row?reply(row):fail('Round unavailable.',404);
 }
 return fail('Unknown action.',404);
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 try{
  if(path.startsWith('/api/'))return await api(req,env.DB,path.slice(5));
  const key=path==='/'?'/index.html':Object.hasOwn(assets,path)?path:path+'.html';
  if(!Object.hasOwn(assets,key))return new Response('Not found',{status:404});
  const type={html:'text/html',mjs:'text/javascript',css:'text/css',csv:'text/csv',json:'application/json'}[key.split('.').pop()];
  const bytes=Uint8Array.from(atob(assets[key]),c=>c.charCodeAt(0));
  const stream=new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(req.method==='HEAD'?null:stream,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
 }catch(e){console.error('GapLab request failure',e.name);return fail('Service unavailable. Please retry.',503)}
}};
