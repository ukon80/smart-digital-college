'use strict';
const $=s=>document.querySelector(s),E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let S={me:null,csrf:null,L:{classes:[],sections:[],subjects:[],teachers:[]}};
const toast=(m,bad)=>{const t=$('#toast');t.textContent=m;t.style.background=bad?'var(--bad)':'';t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),3200)};
async function api(p,method='GET',body){
  const r=await fetch('/api'+p,{method,headers:{'Content-Type':'application/json','X-CSRF-Token':S.csrf||''},body:body?JSON.stringify(body):undefined});
  const j=await r.json().catch(()=>({}));if(r.status===401&&S.me){S.me=null;boot();}
  if(!r.ok)throw new Error(j.error||'Request failed');return j;
}
const go=async(fn)=>{try{return await fn()}catch(e){toast(e.message,1)}};
const nm=(k,id)=>S.L[k].find(x=>x.id===id)?.name??'—';
const secLabel=s=>`${nm('classes',s.class_id)} – ${s.name}`;
const theme=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');
const setTheme=t=>{document.documentElement.dataset.theme=t;localStorage.setItem('theme',t)};setTheme(theme);

function tools(){
  $('#tools').innerHTML=`<button id="th" aria-label="Toggle dark mode">◐ Theme</button>`+(S.me?`<span>${E(S.me.name)} (${S.me.role})</span><button id="pwb">Password</button><button id="lo">Sign out</button>`:'');
  $('#th').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
  if(S.me){$('#lo').onclick=async()=>{await api('/logout','POST');S.me=null;boot()};$('#pwb').onclick=()=>form('Change password',[['current','Current password','password'],['password','New password (8+ characters)','password']],{},v=>api('/me/password','POST',v))}
}
async function boot(){
  const c=await fetch('/api/csrf').then(r=>r.json());S.csrf=c.csrf;
  const m=await fetch('/api/me');
  if(m.ok){S.me=await m.json();S.csrf=S.me.csrf;await loadL();tools();shell()}else{S.me=null;tools();login()}
}
const loadL=async()=>{S.L=await api('/lookups')};
function login(){
  $('#app').innerHTML=`<form class="card login" id="lf"><h2>Sign in</h2><label for="u">Username</label><input id="u" autocomplete="username" required>
  <label for="p">Password</label><input id="p" type="password" autocomplete="current-password" required><div class="err" id="le" role="alert"></div><button class="pri" style="width:100%;margin-top:8px">Sign in</button></form>`;
  $('#lf').onsubmit=async e=>{e.preventDefault();try{const r=await api('/login','POST',{username:$('#u').value,password:$('#p').value});S.csrf=r.csrf;boot()}catch(x){$('#le').textContent=x.message}};
}
const NAV={admin:[['dashboard','Dashboard'],['students','Students'],['teachers','Teachers'],['classes','Classes'],['sections','Sections'],['subjects','Subjects'],['assignments','Teacher Assignments'],['attendance','Attendance & Reports'],['announcements','Announcements'],['notifications','Notifications'],['exams','Exams'],['holidays','Holidays'],['events','Events'],['calendar','Academic Calendar'],['accounts','User Accounts'],['audit','Audit Logs'],['settings','System Settings']],
 teacher:[['dashboard','Dashboard'],['mark','Mark Attendance'],['announcements','Announcements'],['notifications','Notifications'],['exams','Exams'],['calendar','Academic Calendar']],
 student:[['dashboard','My Dashboard'],['myatt','My Attendance'],['announcements','Announcements'],['notifications','Notifications'],['exams','Exams'],['calendar','Academic Calendar']]};
function shell(){
  $('#app').innerHTML=`<div class="shell"><nav aria-label="Main">${NAV[S.me.role].map(([k,l])=>`<a href="#/${k}" data-k="${k}">${l}</a>`).join('')}</nav><main id="main"></main></div>`;
  if(!location.hash)location.hash='#/dashboard';route();
}
addEventListener('hashchange',()=>S.me&&route());
async function route(){
  const k=(location.hash.slice(2)||'dashboard');document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.k===k));
  const v=V[k];if(!v||!NAV[S.me.role].some(n=>n[0]===k)){$('#main').innerHTML='<div class="empty">Page not available.</div>';return}
  $('#main').innerHTML='<div class="empty">Loading…</div>';
  try{await loadL();const h=await v();$('#main').innerHTML=h;if(AFTER.fn){AFTER.fn();AFTER.fn=null}}catch(e){$('#main').innerHTML=`<div class="card err">${E(e.message)}</div>`}
}
const AFTER={};
// ---------- generic UI helpers ----------
function form(title,fields,vals,onSave){
  const d=$('#dlg');
  d.innerHTML=`<form method="dialog" id="df"><h2>${E(title)}</h2>${fields.map(([k,l,t,o])=>{const v=vals[k]??'';
    const inp=t==='select'?`<select id="f_${k}" name="${k}"><option value="">— ${o.blank||'select'} —</option>${o.opts.map(([id,lb])=>`<option value="${E(id)}" ${String(id)===String(v)?'selected':''}>${E(lb)}</option>`).join('')}</select>`
     :t==='textarea'?`<textarea id="f_${k}" name="${k}" rows="3">${E(v)}</textarea>`:`<input id="f_${k}" name="${k}" type="${t||'text'}" value="${t==='password'?'':E(v)}" ${t==='password'?'autocomplete="new-password"':''}>`;
    return`<div data-f="${k}"><label for="f_${k}">${E(l)}</label>${inp}</div>`}).join('')}<div class="err" id="fe" role="alert"></div>
    <div class="row" style="margin-top:14px"><button class="pri" value="ok">Save</button><button type="button" id="dc">Cancel</button></div></form>`;
  d.showModal();$('#dc').onclick=()=>d.close();
  const f=$('#df');f.dispatchEvent(new Event('init'));
  f.onsubmit=async e=>{e.preventDefault();const v={};new FormData(f).forEach((x,k)=>v[k]=x);
    try{await onSave(v);d.close();toast('Saved');route()}catch(x){$('#fe').textContent=x.message}};
  return f;
}
const opts=(k,fn=x=>x.name)=>S.L[k].map(x=>[x.id,fn(x)]);
const secOpts=cid=>S.L.sections.filter(s=>!cid||s.class_id===+cid).map(s=>[s.id,secLabel(s)]);
function linkClassSection(f){const c=f.querySelector('[name=class_id]'),s=f.querySelector('[name=section_id]');if(!c||!s)return;
  const cur=s.value,fill=()=>{s.innerHTML=`<option value="">— ${s.dataset.blank||'select'} —</option>`+secOpts(c.value).map(([i,l])=>`<option value="${i}" ${String(i)===cur?'selected':''}>${E(l)}</option>`).join('')};c.onchange=()=>{s.value='';fill()};fill()}
function table(rows,cols,{search=true,actions}={}){
  const id='t'+Math.random().toString(36).slice(2,7);let q='',sort=null,asc=true,page=0;const N=10;
  const view=()=>{let r=rows.filter(x=>!q||cols.some(c=>String(c.v(x)).toLowerCase().includes(q)));
    if(sort!=null)r=[...r].sort((a,b)=>String(cols[sort].v(a)).localeCompare(String(cols[sort].v(b)),undefined,{numeric:true})*(asc?1:-1));
    const pages=Math.max(1,Math.ceil(r.length/N));page=Math.min(page,pages-1);const p=r.slice(page*N,page*N+N);
    $('#'+id).innerHTML=`${search?`<div class="row"><input id="${id}s" type="search" placeholder="Search…" value="${E(q)}" aria-label="Search"></div>`:''}
     <div class="tw"><table><thead><tr>${cols.map((c,i)=>`<th data-i="${i}">${E(c.h)}${sort===i?(asc?' ▲':' ▼'):''}</th>`).join('')}${actions?'<th></th>':''}</tr></thead>
     <tbody>${p.map((x,i)=>`<tr>${cols.map(c=>`<td class="${c.wrap?'wrap':''}">${c.html?c.v(x):E(c.v(x))}</td>`).join('')}${actions?`<td>${actions(x)}</td>`:''}</tr>`).join('')||`<tr><td colspan="${cols.length+1}" class="empty">Nothing here yet.</td></tr>`}</tbody></table></div>
     <div class="row"><button class="sm" id="${id}p" ${page?'':'disabled'}>Prev</button><span>Page ${page+1} of ${pages} · ${r.length} records</span><button class="sm" id="${id}n" ${page<pages-1?'':'disabled'}>Next</button></div>`;
    const s=$('#'+id+'s');if(s){s.oninput=()=>{q=s.value.toLowerCase();page=0;const pos=s.selectionStart;view();$('#'+id+'s').focus();$('#'+id+'s').setSelectionRange(pos,pos)}}
    $('#'+id+'p').onclick=()=>{page--;view()};$('#'+id+'n').onclick=()=>{page++;view()};
    document.querySelectorAll('#'+id+' th[data-i]').forEach(th=>th.onclick=()=>{const i=+th.dataset.i;asc=sort===i?!asc:true;sort=i;view()});
    $('#'+id).querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>actions.handle(b.dataset.act,+b.dataset.id));};
  const prev=AFTER.fn;AFTER.fn=()=>{prev?.();view()};return`<div id="${id}"></div>`;
}
// ---------- generic CRUD pages for admin ----------
const lk=(k,f)=>id=>id==null?'All':nm(k,id);
const CF={
 classes:{t:'Classes',cols:[['Class',r=>r.name]],f:()=>[['name','Class name (e.g. 11th)']]},
 sections:{t:'Sections',cols:[['Class',r=>nm('classes',r.class_id)],['Section',r=>r.name]],f:()=>[['class_id','Class','select',{opts:opts('classes')}],['name','Section name']]},
 subjects:{t:'Subjects',cols:[['Subject',r=>r.name]],f:()=>[['name','Subject name']]},
 assignments:{r:'teaching',t:'Teacher assignments',cols:[['Teacher',r=>nm('teachers',r.teacher_id)],['Subject',r=>nm('subjects',r.subject_id)],['Class',r=>nm('classes',r.class_id)],['Section',r=>nm('sections',r.section_id)]],
  f:()=>[['teacher_id','Teacher','select',{opts:opts('teachers')}],['subject_id','Subject','select',{opts:opts('subjects')}],['class_id','Class','select',{opts:opts('classes')}],['section_id','Section','select',{opts:[]}]]},
 exams:{t:'Exams',cols:[['Exam',r=>r.name],['Date',r=>r.date],['Time',r=>r.time||''],['Class',r=>nm('classes',r.class_id)],['Section',r=>lk('sections')(r.section_id)],['Subject',r=>lk('subjects')(r.subject_id)],['Room',r=>r.room||'']],
  f:()=>[['name','Exam name'],['class_id','Class','select',{opts:opts('classes')}],['section_id','Section','select',{opts:[],blank:'all sections'}],['subject_id','Subject','select',{opts:opts('subjects'),blank:'all subjects'}],['date','Date','date'],['time','Time','time'],['room','Room'],['instructions','Instructions','textarea']]},
 holidays:{t:'Holidays & off days',cols:[['Date',r=>r.date],['Title',r=>r.title],['Description',r=>r.description||'']],f:()=>[['title','Title'],['date','Date','date'],['description','Description','textarea']]},
 events:{t:'College events',cols:[['Event',r=>r.name],['Date',r=>r.date],['Time',r=>r.time||''],['Venue',r=>r.venue||''],['Organizer',r=>r.organizer||''],['Status',r=>r.status]],
  f:()=>[['name','Event name'],['description','Description','textarea'],['date','Date','date'],['time','Time','time'],['venue','Venue'],['organizer','Organizer'],['banner','Banner image link (https://…)'],['status','Status','select',{opts:['Scheduled','Ongoing','Completed','Cancelled'].map(x=>[x,x])}]]},
 announcements:{t:'Announcements',cols:[['Title',r=>r.title],['Category',r=>r.category],['Priority',r=>r.priority],['Audience',r=>r.audience+(r.target_id?' #'+r.target_id:'')],['Publish',r=>r.publish_at],['Expires',r=>r.expires_at||'—']],
  f:()=>[['title','Title'],['body','Description','textarea'],['category','Category','select',{opts:['General','Important','Exam','Holiday','Emergency','Function','Event','Academic','Attendance'].map(x=>[x,x])}],['priority','Priority','select',{opts:['Low','Normal','High','Urgent'].map(x=>[x,x])}],
   ['publish_at','Publish date','date'],['expires_at','Expiry date (optional)','date'],['audience','Audience','select',{opts:['all','students','teachers','class','section','subject','teacher'].map(x=>[x,x])}],['target_id','Target (only for class / section / subject / teacher)','select',{opts:[],blank:'none'}],['attachment','Attachment link (optional, https://…)']]}
};
const crud=k=>async()=>{
  const c=CF[k],r=c.r||k,rows=await api('/r/'+r);const T=c.t;
  AFTER.fn=null;const html=table(rows,c.cols.map(([h,v])=>({h,v})),{actions:Object.assign(x=>`<button class="sm" data-act="e" data-id="${x.id}">Edit</button> <button class="sm danger" data-act="d" data-id="${x.id}">Delete</button>`,{
   handle:(a,id)=>{const row=rows.find(x=>x.id===id);
    if(a==='d'){if(confirm('Delete this record? Records already used by attendance or exams cannot be deleted; deactivate or reassign instead.'))go(async()=>{await api(`/r/${r}/${id}`,'DELETE');toast('Deleted');route()});return}
    open(row)}})});
  const prev=AFTER.fn;AFTER.fn=()=>{prev();$('#add').onclick=()=>open({})};
  function open(row){const f=form((row.id?'Edit ':'Add ')+T.toLowerCase(),c.f(),row,v=>api(row.id?`/r/${r}/${row.id}`:'/r/'+r,row.id?'PUT':'POST',v));
    linkClassSection(f);
    if(k==='announcements'){const a=f.querySelector('[name=audience]'),t=f.querySelector('[name=target_id]');const fill=()=>{const m={class:opts('classes'),section:secOpts(),subject:opts('subjects'),teacher:opts('teachers')}[a.value]||[];
      t.innerHTML='<option value="">— none —</option>'+m.map(([i,l])=>`<option value="${i}" ${String(i)===String(row.target_id)?'selected':''}>${E(l)}</option>`).join('');t.disabled=!m.length};a.onchange=()=>{row.target_id=null;fill()};fill();if(!row.publish_at)f.querySelector('[name=publish_at]').value=new Date().toISOString().slice(0,10)}}
  return`<div class="row"><h2>${T}</h2><button class="pri" id="add">+ Add</button></div><div class="card">${html}</div>`;
};
// ---------- accounts ----------
const accounts=role=>async()=>{
  const all=await api('/users');const rows=role?all.filter(u=>u.role===role):all;
  const cols=[{h:'Name',v:u=>u.name},{h:'Username',v:u=>u.username},...(role==='student'||!role?[{h:'Roll',v:u=>u.roll_no||''},{h:'Class / section',v:u=>u.class_id?nm('classes',u.class_id)+' – '+nm('sections',u.section_id):''}]:[]),
   ...(!role?[{h:'Role',v:u=>u.role}]:[]),{h:'Status',v:u=>u.active?'<span class="ok">Active</span>':'<span class="err">Inactive</span>',html:1}];
  AFTER.fn=null;const t=table(rows,cols,{actions:Object.assign(u=>`<button class="sm" data-act="e" data-id="${u.id}">Edit</button> <button class="sm" data-act="p" data-id="${u.id}">Reset password</button> <button class="sm" data-act="t" data-id="${u.id}">${u.active?'Deactivate':'Activate'}</button>`,{handle:(a,id)=>{const u=rows.find(x=>x.id===id);
    if(a==='t')return go(async()=>{await api('/users/'+id,'PUT',{...u,active:!u.active});toast('Updated');route()});
    if(a==='p')return form('Reset password for '+u.name,[['password','New password (8+ characters)','password']],{},v=>api(`/users/${id}/password`,'POST',v));
    open(u)}})});
  const prev=AFTER.fn;AFTER.fn=()=>{prev();$('#add').onclick=()=>open({role:role||'student'})};
  function open(u){const r=u.role,fs=[['name','Full name'],['username','Username'],...(u.id?[]:[['password','Initial password (8+ characters)','password']])];
    if(!u.id&&!role)fs.unshift(['role','Role','select',{opts:[['student','Student'],['teacher','Teacher'],['admin','Admin']]}]);
    fs.push(['roll_no','Roll number'],['class_id','Class','select',{opts:opts('classes')}],['section_id','Section','select',{opts:[]}]);
    const f=form((u.id?'Edit ':'Add ')+(r||'user'),fs,u,v=>{v.role=u.id?u.role:(role||v.role);return api(u.id?'/users/'+u.id:'/users',u.id?'PUT':'POST',v)});linkClassSection(f);
    const sync=()=>{const rr=u.id?u.role:(role||f.querySelector('[name=role]')?.value);['roll_no','class_id','section_id'].forEach(k=>f.querySelector(`[data-f=${k}]`).style.display=rr==='student'?'':'none')};
    f.querySelector('[name=role]')?.addEventListener('change',sync);sync()}
  return`<div class="row"><h2>${role==='student'?'Students':role==='teacher'?'Teachers':'User accounts'}</h2><button class="pri" id="add">+ Add</button></div><div class="card">${t}</div>`;
};
// ---------- dashboards ----------
const pct=(p,th)=>p==null?'<span class="pill">No data</span>':`<div class="bar" title="${p}%"><i class="${p<th?'low':''}" style="width:${p}%"></i></div><small class="${p<th?'err':''}">${p}%${p<th?' — below '+th+'%':''}</small>`;
const list=(a,f,empty)=>a.length?a.map(f).join(''):`<div class="empty">${empty}</div>`;
const annCard=a=>`<div class="card ${a.priority}"><b>${E(a.title)}</b> <span class="pill">${E(a.category)}</span> <span class="pill ${a.priority}">${E(a.priority)}</span><br><small>${E(a.publish_at)}${a.expires_at?' → '+E(a.expires_at):''} ${a.author?'· '+E(a.author):''}</small><p>${E(a.body)}</p>${/^https?:\/\//.test(a.attachment||'')?`<a href="${E(a.attachment)}" target="_blank" rel="noopener noreferrer">Attachment</a>`:''}</div>`;
const side=d=>`<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"><div class="card"><h3>Recent announcements</h3>${list(d.announcements,a=>`<p><b>${E(a.title)}</b><br><small>${E(a.publish_at)}</small></p>`,'No announcements.')}</div>
 <div class="card"><h3>Upcoming exams</h3>${list(d.exams,e=>`<p><b>${E(e.name)}</b><br><small>${E(e.date)} ${E(e.time||'')} ${E(e.room||'')}</small></p>`,'No upcoming exams.')}</div>
 <div class="card"><h3>Holidays &amp; events</h3>${list([...d.holidays.map(h=>({n:h.title,d:h.date})),...d.events.map(e=>({n:e.name,d:e.date}))].sort((a,b)=>a.d.localeCompare(b.d)).slice(0,5),x=>`<p><b>${E(x.n)}</b><br><small>${E(x.d)}</small></p>`,'Nothing scheduled.')}</div></div>`;
const V={
 async dashboard(){const d=await api('/dashboard');
  if(d.role==='admin'){const done=d.steps.filter(s=>s.done).length,c=d.counts,t=d.today;
   return`<h2>Admin dashboard</h2><div class="card"><h3>Setup progress — ${done} of ${d.steps.length} steps</h3><div class="bar"><i style="width:${100*done/d.steps.length}%"></i></div>
    ${d.steps.map(s=>`<div class="check ${s.done?'done':''}"><span class="dot">${s.done?'✓':''}</span>${s.done?E(s.label):`<a href="#/${s.to}">${E(s.label)}</a> <small class="warn">missing</small>`}</div>`).join('')}</div>
    <div class="grid">${[['Students',c.students],['Teachers',c.teachers],['Classes',c.classes],['Sections',c.sections],['Subjects',c.subjects]].map(([l,n])=>`<div class="card stat"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
    <div class="card"><h3>Today's attendance</h3>${t.total?`${t.present} present · ${t.absent} absent · ${t.late} late · ${t.leave} leave (${t.total} entries)`:'<span class="empty">No attendance marked today.</span>'}</div>`+side(d)}
  if(d.role==='teacher')return`<h2>Welcome, ${E(S.me.name)}</h2><div class="card"><h3>My classes and subjects</h3>${list(d.assignments,a=>`<div class="check"><b>${E(a.subject)}</b> · ${E(a.class)} – ${E(a.section)} · ${a.students} students</div>`,'No assignments yet. Ask the admin to assign you subjects, classes and sections.')}${d.assignments.length?'<a href="#/mark"><button class="pri">Mark attendance</button></a>':''}</div>`+side(d);
  const p=d.profile;return`<h2>Welcome, ${E(p.name)}</h2><div class="grid"><div class="card stat"><b>${E(p.roll_no??'—')}</b><span>Roll number</span></div><div class="card stat"><b>${E(p.class??'—')}</b><span>Class</span></div><div class="card stat"><b>${E(p.section??'—')}</b><span>Section</span></div><div class="card stat"><b>${d.overall.pct??'—'}${d.overall.pct!=null?'%':''}</b><span>Overall attendance</span></div></div>
   ${d.overall.pct!=null&&d.overall.pct<d.threshold?`<div class="card err" role="alert">Your overall attendance is below the required ${d.threshold}%.</div>`:''}
   <div class="card"><h3>My subjects</h3>${list(d.subjects,s=>`<div style="margin:10px 0"><b>${E(s.name)}</b> <small>· ${E(s.teacher)} · ${s.total} classes recorded</small>${pct(s.pct,d.threshold)}</div>`,'No subjects assigned to your class yet.')}</div>`+side(d)},
 students:accounts('student'),teachers:accounts('teacher'),accounts:accounts(null),classes:crud('classes'),sections:crud('sections'),subjects:crud('subjects'),assignments:crud('assignments'),exams:async()=>S.me.role==='admin'?crud('exams')():examList(),holidays:crud('holidays'),events:crud('events'),
 async announcements(){if(S.me.role==='admin')return crud('announcements')();const f=await api('/feed');return`<h2>Announcements</h2>${list(f.announcements,annCard,'No announcements for you right now.')}`},
 async notifications(){const n=await api('/notifications');
  AFTER.fn=()=>{$('#ra')?.addEventListener('click',()=>go(async()=>{await api('/notifications/read-all','POST');route()}));document.querySelectorAll('[data-rd]').forEach(b=>b.onclick=()=>go(async()=>{await api('/notifications/'+b.dataset.rd+'/read','POST');route()}))};
  return`<div class="row"><h2>Notifications</h2><button id="ra">Mark all as read</button></div>${list(n,x=>`<div class="card ${x.read_at?'':'unread'}"><b>${E(x.title)}</b> <span class="pill">${E(x.category||'')}</span> <small>${E(x.created_at)}</small><p>${E(x.body||'')}</p>${x.read_at?'':`<button class="sm" data-rd="${x.id}">Mark as read</button>`}</div>`,'No notifications yet.')}`},
 async calendar(){const f=await api('/feed');const ym=AFTER.ym||new Date().toISOString().slice(0,7);const[y,m]=ym.split('-').map(Number),first=new Date(y,m-1,1),days=new Date(y,m,0).getDate(),td=new Date().toISOString().slice(0,10);
  const items=[...f.exams.map(e=>({d:e.date,t:e.name,c:'exam'})),...f.holidays.map(e=>({d:e.date,t:e.title,c:'holiday'})),...f.events.map(e=>({d:e.date,t:e.name,c:'event'}))];
  AFTER.fn=()=>{const mv=n=>{const x=new Date(y,m-1+n,1);AFTER.ym=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0');route()};$('#pm').onclick=()=>mv(-1);$('#nm').onclick=()=>mv(1)};
  let cells=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<div class="h">${d}</div>`).join('')+'<div class="h"></div>'.repeat(first.getDay());
  for(let i=1;i<=days;i++){const ds=`${ym}-${String(i).padStart(2,'0')}`;cells+=`<div class="${ds===td?'t':''}">${i}${items.filter(x=>x.d===ds).map(x=>`<span class="ev ${x.c}" title="${E(x.t)}">${E(x.t)}</span>`).join('')}</div>`}
  return`<div class="row"><h2>Academic calendar</h2><button id="pm">◀</button><b>${first.toLocaleString('en',{month:'long',year:'numeric'})}</b><button id="nm">▶</button></div><p><span class="ev exam" style="display:inline">Exam</span> <span class="ev holiday" style="display:inline">Holiday</span> <span class="ev event" style="display:inline">Event</span></p><div class="cal">${cells}</div>`},
 async mark(){const as=await api('/teacher/assignments');if(!as.length)return'<h2>Mark attendance</h2><div class="empty">You have no assignments yet. Ask the admin to assign you.</div>';
  AFTER.fn=()=>{const sel=$('#as'),dt=$('#dt');const load=()=>go(async()=>{const a=as[sel.value];const r=await api(`/roster?class_id=${a.class_id}&section_id=${a.section_id}&subject_id=${a.subject_id}&date=${dt.value}`);
    $('#ro').innerHTML=r.length?`<div class="tw"><table><thead><tr><th>Roll</th><th>Name</th><th>Status</th></tr></thead><tbody>${r.map(s=>`<tr><td>${E(s.roll_no)}</td><td>${E(s.name)}</td><td>${['Present','Absent','Late','Leave'].map(x=>`<label style="display:inline;margin-right:10px"><input type="radio" style="width:auto" name="s${s.id}" value="${x}" ${(s.status||'Present')===x?'checked':''}> <span class="${x}">${x}</span></label>`).join('')}</td></tr>`).join('')}</tbody></table></div><button class="pri" id="sv" style="margin-top:12px">Save attendance</button>`:'<div class="empty">No active students in this section.</div>';
    $('#sv')?.addEventListener('click',()=>go(async()=>{await api('/attendance','POST',{class_id:a.class_id,section_id:a.section_id,subject_id:a.subject_id,date:dt.value,records:r.map(s=>({student_id:s.id,status:document.querySelector(`[name=s${s.id}]:checked`).value}))});toast('Attendance saved')}))});
    sel.onchange=dt.onchange=load;load()};
  return`<h2>Mark attendance</h2><div class="card"><div class="row"><select id="as" aria-label="Class and subject">${as.map((a,i)=>`<option value="${i}">${E(a.subject)} — ${E(a.class)} ${E(a.section)} (${a.students})</option>`).join('')}</select><input type="date" id="dt" value="${new Date().toISOString().slice(0,10)}" max="${new Date().toISOString().slice(0,10)}"></div><div id="ro"></div></div>`},
 async myatt(){const [a,d]=await Promise.all([api('/my/attendance'),api('/dashboard')]);AFTER.fn=null;
  return`<h2>My attendance</h2><div class="card">${d.subjects.map(s=>`<div style="margin:10px 0"><b>${E(s.name)}</b>${pct(s.pct,d.threshold)}</div>`).join('')||'<div class="empty">No subjects yet.</div>'}</div><div class="card">${table(a,[{h:'Date',v:r=>r.date},{h:'Subject',v:r=>r.subject},{h:'Status',v:r=>`<span class="${r.status}">${r.status}</span>`,html:1}])}</div>`},
 async attendance(){const[recs,rep]=await Promise.all([api('/attendance'),api('/reports/attendance?group=subject')]);
  const rt=(g)=>api('/reports/attendance?group='+g).then(r=>`<div class="tw"><table><thead><tr><th>${g}</th><th>Total</th><th>Present</th><th>Absent</th><th>Late</th><th>Leave</th><th>%</th></tr></thead><tbody>${r.rows.map(x=>`<tr><td>${E(x.label)}</td><td>${x.total}</td><td>${x.present}</td><td>${x.absent}</td><td>${x.late}</td><td>${x.leave}</td><td class="${x.pct!=null&&x.pct<r.threshold?'err':''}">${x.pct??'—'}${x.pct!=null&&x.pct<r.threshold?' ⚠':''}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">No attendance recorded.</td></tr>'}</tbody></table></div>`);
  AFTER.fn=()=>{const sel=$('#rg'),go_=()=>rt(sel.value).then(h=>$('#rp').innerHTML=h);sel.onchange=go_;go_()};
  const t=table(recs,[{h:'Date',v:r=>r.date},{h:'Student',v:r=>r.student},{h:'Class',v:r=>r.class+' '+r.section},{h:'Subject',v:r=>r.subject},{h:'Teacher',v:r=>r.teacher||''},{h:'Status',v:r=>`<span class="${r.status}">${r.status}</span>`,html:1}],{actions:Object.assign(r=>`<select class="sm" data-st="${r.id}" aria-label="Correct status">${['Present','Absent','Late','Leave'].map(s=>`<option ${s===r.status?'selected':''}>${s}</option>`).join('')}</select> <button class="sm danger" data-act="d" data-id="${r.id}">Delete</button>`,{handle:(a,id)=>{if(confirm('Delete this attendance record?'))go(async()=>{await api('/attendance/'+id,'DELETE');route()})}})});
  const p=AFTER.fn;AFTER.fn=()=>{p();document.addEventListener('change',e=>{const id=e.target.dataset?.st;if(id)go(async()=>{await api('/attendance/'+id,'PUT',{status:e.target.value});toast('Corrected')})},{once:false})};
  return`<h2>Attendance &amp; reports</h2><div class="card"><div class="row"><h3>Report</h3><select id="rg"><option value="subject">Subject-wise</option><option value="class">Class-wise</option><option value="student">Student-wise</option><option value="daily">Daily</option><option value="monthly">Monthly</option></select></div><small>Percentage = (Present + Late) ÷ (all entries except Leave). Rows below the threshold are flagged.</small><div id="rp"></div></div><div class="card"><h3>Records (latest 500)</h3>${t}</div>`},
 async audit(){const a=await api('/audit');AFTER.fn=null;return`<h2>Audit logs</h2><div class="card">${table(a,[{h:'When',v:r=>r.at},{h:'User',v:r=>r.username||'—'},{h:'Action',v:r=>r.action},{h:'Detail',v:r=>r.detail||'',wrap:1}])}</div>`},
 async settings(){const s=await api('/settings');AFTER.fn=()=>$('#sf').onsubmit=e=>{e.preventDefault();go(async()=>{await api('/settings','PUT',{attendance_threshold:$('#th2').value});toast('Saved')})};
  return`<h2>System settings</h2><form class="card" id="sf" style="max-width:420px"><label for="th2">Attendance warning threshold (%)</label><input id="th2" type="number" min="0" max="100" value="${E(s.attendance_threshold)}"><br><br><button class="pri">Save settings</button></form>`}
};
async function examList(){const f=await api('/feed');AFTER.fn=null;return`<h2>Exams</h2><div class="card">${table(f.exams,[{h:'Exam',v:e=>e.name},{h:'Date',v:e=>e.date},{h:'Time',v:e=>e.time||''},{h:'Subject',v:e=>lk('subjects')(e.subject_id)},{h:'Room',v:e=>e.room||''},{h:'Instructions',v:e=>e.instructions||'',wrap:1}])}</div>`}
boot();
