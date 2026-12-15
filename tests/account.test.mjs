import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import fs from 'node:fs';
import {replaySessions} from '../dist/practice-data.mjs';
const sql=new DatabaseSync(':memory:');
const DB={prepare(s){const st=sql.prepare(s);let args=[];return {
 bind(...a){args=a;return this},first(){return st.get(...args)||null},
 all(){return {results:st.all(...args)}},run(){return {meta:st.run(...args)}}}},
 batch:async items=>items.map(item=>item.run())};
const root='https://test.local';
const request=async(path,body={},cookie='',status=200)=>{
 const res=await worker.fetch(new Request(root+'/api/'+path,{method:'POST',headers:{origin:root,cookie,'X-GapLab':'1','Content-Type':'application/json'},body:JSON.stringify(body)}),{DB});
 const data=await res.json();
 assert.equal(res.status,status,path+' '+JSON.stringify(data));
 return {...data,cookie:res.headers.get('set-cookie')?.split(';')[0]};
};
const password=crypto.randomUUID(), account={login:'student_a',password};
const a=await request('register',account),b=await request('register',{login:'student_b',password:crypto.randomUUID()});
await request('login',{...account,password:crypto.randomUUID()},'',403);
console.log('PASS wrong password rejected');
const bars=replaySessions(fs.readFileSync('dist/time-study/mnq.csv','utf8'))[0];
const move={owner:a.user.id,bar:bars[50].t,guess:'down',strategy:'Practice',rid:crypto.randomUUID()};
assert.equal((await request('save',move,a.cookie)).saved,true);
assert.equal((await request('save',move,a.cookie)).saved,false);
const record=await request('round',move,a.cookie);
assert.equal(record.finish,bars[55].c);
assert.equal(record.outcome,bars[55].c===bars[50].c?'tie':bars[55].c<bars[50].c?'win':'loss');
assert.equal((await request('history',{},a.cookie)).stats.total,1);
console.log('PASS server scores historical candles and ignores duplicate save');
await request('round',move,b.cookie,404);
assert.equal((await request('history',{uid:a.user.id},b.cookie)).rows.length,0);
await request('save',move,b.cookie,403);
console.log('PASS second account cannot retrieve first account round');
await request('name',{name:'Study A'},a.cookie);
await request('logout',{},a.cookie);
await request('history',{},a.cookie,401);
const fresh=await request('login',account);
assert.equal(fresh.user.name,'Study A');
assert.equal((await request('history',{},fresh.cookie)).rows[0].rid,move.rid);
console.log('PASS name and saved result survive re-login');
const next=crypto.randomUUID();
await request('password',{current:password,password:next},fresh.cookie);
await request('login',account,'',403);
await request('history',{},fresh.cookie,401);
const updated=await request('login',{...account,password:next});
console.log('PASS password changed and previous session invalidated');
sql.exec('UPDATE sessions SET expires=1');
await request('history',{},updated.cookie,401);
await request('save',move,updated.cookie,401);
console.log('PASS expired session rejected on read and save');
for(const file of ['index.html','practice.mjs','account.mjs','style.css','time-study/mnq.csv','spec.html']){
 const r=await worker.fetch(new Request(root+'/'+file),{DB});assert.equal(await r.text(),fs.readFileSync((fs.existsSync('hosted/'+file)?'hosted/':'dist/')+file,'utf8'));
}
console.log('PASS static assets served unchanged');
