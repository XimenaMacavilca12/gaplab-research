const by=id=>document.getElementById(id);
export async function api(action,body={}){
 const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-GapLab':'1'},body:JSON.stringify(body)});
 const data=await r.json();
 if(!r.ok)throw Error(data.error||'Please try again.');
 return data;
}
const box=document.createElement('dialog');
box.id='member';
document.body.append(box);
let user=null,offset=0,version=0;
export function owner(){return user?.id}
function change(next){
 user=next;
 by('accountOpen').textContent=user?'My history':'Sign in';
 if(by('saveRound'))by('saveRound').hidden=true;
}
function frame(title,content){
 box.innerHTML='<div class="memberhead"><h2 id="memberTitle"></h2><button class="button small" id="dismiss">Close</button></div><p role="status" id="accountMessage"></p>'+content;
 box.setAttribute('aria-labelledby','memberTitle');
 by('memberTitle').textContent=title;
 by('dismiss').onclick=()=>box.close();
 if(!box.open)box.showModal();
 box.querySelector('input')?.focus();
}
function message(t){by('accountMessage').textContent=t}
function form(id,action,done){
 const f=by(id);
 f.onsubmit=async e=>{
  e.preventDefault(); const btn=f.querySelector('button');btn.disabled=true;
  try{const data=await api(action,Object.fromEntries(new FormData(f)));await done(data)}
  catch(err){message(err.message)}finally{btn.disabled=false}
 };
}
function login(create=false){
 const label=create?'Create account':'Sign in';
 frame(label,`<p>Save replay results and track your accuracy across devices. Use a unique practice password. There is no password recovery.</p>
 <form id="loginForm"><label>Username<input name="login" autocomplete="username" required minlength="3" maxlength="24" pattern="[a-zA-Z0-9_]{3,24}" placeholder="Letters, numbers or underscores"></label>
 <label>Password<input type="password" name="password" required autocomplete="${create?'new-password':'current-password'}" minlength="12" maxlength="128" placeholder="12–128 characters"></label>
 <button class="button primary">${label}</button></form>
 <button class="button" id="switchMode">${create?'Back to sign in':'Create account'}</button>`);
 by('switchMode').onclick=()=>login(!create);
 form('loginForm',create?'register':'login',async data=>{change(data.user);if(!create){await historyView();return;}box.close();location.hash='practice';if(by('saveNote'))by('saveNote').textContent='Signed in. Start a fresh round to save a prediction.'});
}
function settings(){
 frame('Account settings',`<form id="rename"><label>Display name<input name="name" maxlength="30" required></label><button class="button">Update name</button></form>
 <form id="password"><label>Current password<input name="current" type="password" autocomplete="current-password" required></label>
 <label>New password<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><button class="button primary">Change password and sign out</button></form>
 <button class="button" id="backHistory">Back to history</button>`);
 by('rename').elements.namedItem('name').value=user.name;
 by('backHistory').onclick=()=>historyView();
 form('rename','name',async()=>{change((await api('me')).user);await historyView();message('Display name updated.')});
 form('password','password',()=>{change(null);login();message('Password updated. Sign in again.')});
}
async function historyView(start=0){
 const v=++version;offset=start;
 frame('Private history','<p>Loading saved rounds…</p>');
 try{
 const {stats,rows}=await api('history',{offset});
 if(v!==version||!box.open)return;
 const {wins,losses,total}=stats;
 frame(user.name+' · Private history',`<div class="accountbar"><button class="button" id="replayNow">Practice replay</button><button class="button" id="settings">Settings</button><button class="button" id="logout">Sign out</button></div>
 <div class="statstrip"><strong>${wins+losses?Math.round(100*wins/(wins+losses))+'%':'—'} accuracy</strong> · Wins ${wins} · Losses ${losses} · Ties ${total-wins-losses}</div>
 <p>Five-candle moves · ties excluded from accuracy. Newest saved round first.</p><div id="roundList"></div>
 <div class="accountbar"><button id="newer" class="button">Newer</button><button id="older" class="button">Older</button></div>`);
 by('replayNow').onclick=()=>{box.close();location.hash='practice'};
 by('settings').onclick=settings;
 by('logout').onclick=async()=>{try{await api('logout');change(null);box.close();location.reload()}catch(err){message(err.message)}};
 by('newer').hidden=!offset;by('older').hidden=offset+20>=total;
 by('newer').onclick=()=>historyView(offset-20);by('older').onclick=()=>historyView(offset+20);
 if(!rows.length)by('roundList').textContent='No saved rounds yet. Predict up or down and select Save round after the reveal.';
 for(const row of rows){
 const item=document.createElement('div');item.className='savedItem';
 const head=document.createElement('strong');head.textContent=(!offset&&row===rows[0]?'Latest · ':'')+row.outcome.toUpperCase()+' · Predicted '+row.guess+' · '+row.start+' → '+row.finish;
 const desc=document.createElement('div');desc.textContent=row.strategy+' · Saved '+new Date(row.stamp).toLocaleString();
 item.append(head,desc);by('roundList').append(item);
 }
 }catch(err){change(null);login();message(err.message)}
}
box.onclose=()=>{version++;if(!box.open)box.replaceChildren()};
by('accountOpen').onclick=async()=>{try{user=(await api('me')).user;if(user)await historyView();else{change(null);login()}}catch{frame('Account unavailable','<p>Reconnect and try again.</p>')}};
api('me').then(d=>change(d.user)).catch(()=>{});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
