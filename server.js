// SMART COLLEGE — PAEC Model College For Boys Chashma
const express=require('express'),session=require('express-session'),helmet=require('helmet'),bcrypt=require('bcryptjs'),crypto=require('crypto'),Database=require('better-sqlite3');
const db=new Database(process.env.DB||'college.db');db.pragma('foreign_keys=ON');db.pragma('journal_mode=WAL');
const fk=(t,n)=>`${n} INTEGER REFERENCES ${t}(id)`;
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,username TEXT UNIQUE NOT NULL COLLATE NOCASE,name TEXT NOT NULL,hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN('admin','teacher','student')),active INTEGER NOT NULL DEFAULT 1,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS classes(id INTEGER PRIMARY KEY,name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS sections(id INTEGER PRIMARY KEY,class_id INTEGER NOT NULL REFERENCES classes(id),name TEXT NOT NULL,UNIQUE(class_id,name));
CREATE TABLE IF NOT EXISTS subjects(id INTEGER PRIMARY KEY,name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS students(user_id INTEGER PRIMARY KEY REFERENCES users(id),roll_no TEXT NOT NULL,class_id INTEGER NOT NULL REFERENCES classes(id),section_id INTEGER NOT NULL REFERENCES sections(id));
CREATE TABLE IF NOT EXISTS teaching(id INTEGER PRIMARY KEY,teacher_id INTEGER NOT NULL REFERENCES users(id),subject_id INTEGER NOT NULL REFERENCES subjects(id),class_id INTEGER NOT NULL REFERENCES classes(id),section_id INTEGER NOT NULL REFERENCES sections(id),UNIQUE(teacher_id,subject_id,class_id,section_id));
CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY,student_id INTEGER NOT NULL REFERENCES users(id),subject_id INTEGER NOT NULL REFERENCES subjects(id),class_id INTEGER NOT NULL REFERENCES classes(id),section_id INTEGER NOT NULL REFERENCES sections(id),teacher_id INTEGER REFERENCES users(id),date TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('Present','Absent','Late','Leave')),UNIQUE(student_id,subject_id,date));
CREATE TABLE IF NOT EXISTS announcements(id INTEGER PRIMARY KEY,title TEXT NOT NULL,body TEXT NOT NULL,category TEXT NOT NULL,priority TEXT NOT NULL,publish_at TEXT NOT NULL,expires_at TEXT,audience TEXT NOT NULL,target_id INTEGER,attachment TEXT,created_by INTEGER REFERENCES users(id),created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS exams(id INTEGER PRIMARY KEY,name TEXT NOT NULL,class_id INTEGER NOT NULL REFERENCES classes(id),section_id INTEGER REFERENCES sections(id),subject_id INTEGER REFERENCES subjects(id),date TEXT NOT NULL,time TEXT,room TEXT,instructions TEXT);
CREATE TABLE IF NOT EXISTS holidays(id INTEGER PRIMARY KEY,title TEXT NOT NULL,date TEXT NOT NULL,description TEXT);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,name TEXT NOT NULL,description TEXT,date TEXT NOT NULL,time TEXT,venue TEXT,organizer TEXT,banner TEXT,status TEXT NOT NULL DEFAULT 'Scheduled');
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY,title TEXT NOT NULL,body TEXT,category TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS notification_recipients(notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,user_id INTEGER NOT NULL REFERENCES users(id),read_at TEXT,PRIMARY KEY(notification_id,user_id));
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,user_id INTEGER,action TEXT NOT NULL,detail TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP);
INSERT OR IGNORE INTO settings VALUES('attendance_threshold','75');
`);
if(!db.prepare('SELECT 1 FROM users').get()){
  const user=process.env.ADMIN_USER||'admin',pass=process.env.ADMIN_PASS||crypto.randomBytes(6).toString('hex');
  db.prepare("INSERT INTO users(username,name,hash,role) VALUES(?,?,?,'admin')").run(user,'Administrator',bcrypt.hashSync(pass,12));
  console.log(`\n=== INITIAL ADMIN === username: ${user}  password: ${pass}  (change it after first login)\n`);
}
const q=(s,...a)=>db.prepare(s).all(...a),one=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
const bad=(m,s=400)=>{throw Object.assign(new Error(m),{status:s})};
const log=(req,action,detail)=>run('INSERT INTO audit(user_id,action,detail) VALUES(?,?,?)',req.user?.id??null,action,detail?String(detail).slice(0,500):null);
const today=()=>new Date().toISOString().slice(0,10);
const DATE=/^\d{4}-\d{2}-\d{2}$/,URL_=/^https?:\/\/\S+$/i;
const threshold=()=>+one("SELECT value v FROM settings WHERE key='attendance_threshold'").v;

const app=express();app.set('trust proxy',1);
app.use(helmet());app.use(express.json({limit:'100kb'}));
app.use(session({name:'sc.sid',secret:process.env.SESSION_SECRET||crypto.randomBytes(32).toString('hex'),resave:false,saveUninitialized:false,
  cookie:{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',maxAge:8*3600e3}}));
app.use(express.static('public'));
// CSRF: every mutating request must carry the session's token
app.use('/api',(req,res,next)=>{
  req.session.csrf??=crypto.randomBytes(24).toString('hex');
  if(!['GET','HEAD'].includes(req.method)&&req.get('x-csrf-token')!==req.session.csrf)return res.status(403).json({error:'Invalid CSRF token'});
  if(req.session.uid){const u=one('SELECT id,username,name,role,active FROM users WHERE id=?',req.session.uid);if(u?.active)req.user=u;else req.session.uid=null}
  next();
});
const auth=(...roles)=>(req,res,next)=>!req.user?res.status(401).json({error:'Please sign in'}):roles.length&&!roles.includes(req.user.role)?res.status(403).json({error:'Not allowed'}):next();
const admin=auth('admin');

// ---- auth ----
const tries=new Map();
app.get('/api/csrf',(req,res)=>res.json({csrf:req.session.csrf}));
app.post('/api/login',(req,res)=>{
  const k=req.ip,t=tries.get(k)||{n:0,at:Date.now()};if(Date.now()-t.at>9e5){t.n=0;t.at=Date.now()}
  if(t.n>=10)bad('Too many attempts. Try again in 15 minutes.',429);
  const u=one('SELECT * FROM users WHERE username=?',String(req.body.username||''));
  if(!u||!u.active||!bcrypt.compareSync(String(req.body.password||''),u.hash)){t.n++;tries.set(k,t);bad('Wrong username or password',401)}
  tries.delete(k);req.session.regenerate(()=>{req.session.uid=u.id;req.session.csrf=crypto.randomBytes(24).toString('hex');
    req.user=u;log(req,'login');res.json({csrf:req.session.csrf})});
});
app.post('/api/logout',(req,res)=>req.session.destroy(()=>res.json({ok:1})));
app.get('/api/me',auth(),(req,res)=>res.json({...req.user,csrf:req.session.csrf,threshold:threshold(),
  student:req.user.role==='student'?one('SELECT s.roll_no,s.class_id,s.section_id FROM students s WHERE user_id=?',req.user.id):null}));
app.post('/api/me/password',auth(),(req,res)=>{
  const u=one('SELECT hash FROM users WHERE id=?',req.user.id);
  if(!bcrypt.compareSync(String(req.body.current||''),u.hash))bad('Current password is wrong');
  pw(req.body.password);run('UPDATE users SET hash=? WHERE id=?',bcrypt.hashSync(req.body.password,12),req.user.id);log(req,'password.change');res.json({ok:1});
});
const pw=p=>{if(typeof p!=='string'||p.length<8)bad('Password must be at least 8 characters')};

// ---- users (students, teachers, admins) ----
const section_ok=(c,s)=>{if(!one('SELECT 1 FROM sections WHERE id=? AND class_id=?',s,c))bad('That section does not belong to the selected class')};
const userBody=(b,isNew)=>{
  const o={username:String(b.username||'').trim(),name:String(b.name||'').trim(),role:b.role};
  if(!/^[a-z0-9._-]{3,30}$/i.test(o.username))bad('Username: 3–30 letters, numbers, dot, dash or underscore');
  if(o.name.length<2)bad('Name is required');
  if(!['admin','teacher','student'].includes(o.role))bad('Invalid role');
  if(o.role==='student'){Object.assign(o,{roll_no:String(b.roll_no||'').trim(),class_id:+b.class_id,section_id:+b.section_id});
    if(!o.roll_no||!o.class_id||!o.section_id)bad('Roll number, class and section are required for students');section_ok(o.class_id,o.section_id)}
  return o;
};
app.get('/api/users',admin,(req,res)=>res.json(q(`SELECT u.id,u.username,u.name,u.role,u.active,u.created_at,s.roll_no,s.class_id,s.section_id FROM users u LEFT JOIN students s ON s.user_id=u.id ORDER BY u.name`)));
app.post('/api/users',admin,(req,res)=>{
  const o=userBody(req.body);pw(req.body.password);
  db.transaction(()=>{const id=run('INSERT INTO users(username,name,hash,role) VALUES(?,?,?,?)',o.username,o.name,bcrypt.hashSync(req.body.password,12),o.role).lastInsertRowid;
    if(o.role==='student')run('INSERT INTO students VALUES(?,?,?,?)',id,o.roll_no,o.class_id,o.section_id);res.json({id})})();
  log(req,'user.create',`${o.role}:${o.username}`);
});
app.put('/api/users/:id',admin,(req,res)=>{
  const cur=one('SELECT * FROM users WHERE id=?',req.params.id);if(!cur)bad('Not found',404);
  const o=userBody({...req.body,role:cur.role});const active=req.body.active===undefined?cur.active:+!!req.body.active;
  if(cur.id===req.user.id&&!active)bad('You cannot deactivate your own account');
  db.transaction(()=>{run('UPDATE users SET username=?,name=?,active=? WHERE id=?',o.username,o.name,active,cur.id);
    if(cur.role==='student')run('UPDATE students SET roll_no=?,class_id=?,section_id=? WHERE user_id=?',o.roll_no,o.class_id,o.section_id,cur.id)})();
  log(req,'user.update',cur.username);res.json({ok:1});
});
app.post('/api/users/:id/password',admin,(req,res)=>{pw(req.body.password);
  if(!run('UPDATE users SET hash=? WHERE id=?',bcrypt.hashSync(req.body.password,12),req.params.id).changes)bad('Not found',404);
  log(req,'user.password_reset',req.params.id);res.json({ok:1})});

// ---- generic admin CRUD: name -> [table, fields, required] ----
const R={classes:['classes',['name'],['name']],sections:['sections',['class_id','name'],['class_id','name']],subjects:['subjects',['name'],['name']],
 teaching:['teaching',['teacher_id','subject_id','class_id','section_id'],['teacher_id','subject_id','class_id','section_id']],
 exams:['exams',['name','class_id','section_id','subject_id','date','time','room','instructions'],['name','class_id','date']],
 holidays:['holidays',['title','date','description'],['title','date']],
 events:['events',['name','description','date','time','venue','organizer','banner','status'],['name','date']],
 announcements:['announcements',['title','body','category','priority','publish_at','expires_at','audience','target_id','attachment'],['title','body','category','priority','publish_at','audience']]};
const CATS=['General','Important','Exam','Holiday','Emergency','Function','Event','Academic','Attendance'],PRI=['Low','Normal','High','Urgent'],
 AUD=['all','students','teachers','class','section','subject','teacher'];
function clean(name,b){
  const [,f,req]=R[name],o={};
  for(const k of f){let v=b[k];v=(v===''||v===undefined)?null:typeof v==='string'?v.trim():v;o[k]=v}
  for(const k of req)if(o[k]==null)bad(`${k.replace(/_/g,' ')} is required`);
  for(const k of f){if(k.endsWith('_id')&&o[k]!=null)o[k]=+o[k];if((k==='date'||k.endsWith('_at'))&&o[k]&&!DATE.test(o[k]))bad(`${k} must be YYYY-MM-DD`);
    if((k==='banner'||k==='attachment')&&o[k]&&!URL_.test(o[k]))bad('Links must start with http:// or https://')}
  if(['sections','exams','teaching'].includes(name)&&o.section_id&&o.class_id)section_ok(o.class_id,o.section_id);
  if(name==='teaching'&&!one("SELECT 1 FROM users WHERE id=? AND role='teacher'",o.teacher_id))bad('Selected user is not a teacher');
  if(name==='announcements'){if(!CATS.includes(o.category)||!PRI.includes(o.priority)||!AUD.includes(o.audience))bad('Invalid category, priority or audience');
    if(['class','section','subject','teacher'].includes(o.audience)&&!o.target_id)bad('Pick a target for this audience');
    if(o.expires_at&&o.expires_at<o.publish_at)bad('Expiry must be after publication')}
  return o;
}
app.get('/api/r/:n',admin,(req,res)=>R[req.params.n]?res.json(q(`SELECT * FROM ${R[req.params.n][0]} ORDER BY id DESC`)):bad('Unknown',404));
app.post('/api/r/:n',admin,(req,res)=>{
  const n=req.params.n;if(!R[n])bad('Unknown',404);const o=clean(n,req.body),f=Object.keys(o);
  if(n==='announcements')o.created_by=req.user.id,f.push('created_by');
  const id=run(`INSERT INTO ${R[n][0]}(${f}) VALUES(${f.map(()=>'?')})`,...f.map(k=>o[k])).lastInsertRowid;
  if(n==='announcements')notify(id);log(req,n+'.create',JSON.stringify(o));res.json({id});
});
app.put('/api/r/:n/:id',admin,(req,res)=>{
  const n=req.params.n;if(!R[n])bad('Unknown',404);const o=clean(n,req.body),f=Object.keys(o);
  if(!run(`UPDATE ${R[n][0]} SET ${f.map(k=>k+'=?')} WHERE id=?`,...f.map(k=>o[k]),req.params.id).changes)bad('Not found',404);
  log(req,n+'.update',req.params.id+' '+JSON.stringify(o));res.json({ok:1});
});
app.delete('/api/r/:n/:id',admin,(req,res)=>{const n=req.params.n;if(!R[n])bad('Unknown',404);
  run(`DELETE FROM ${R[n][0]} WHERE id=?`,req.params.id);log(req,n+'.delete',req.params.id);res.json({ok:1})}); // FK RESTRICT protects history

// ---- per-user academic context (drives announcements, exams, notifications) ----
function ctx(u){
  if(u.role==='admin')return{u,admin:1};
  const rows=u.role==='student'?q(`SELECT t.subject_id,s.class_id,s.section_id FROM students s LEFT JOIN teaching t ON t.class_id=s.class_id AND t.section_id=s.section_id WHERE s.user_id=?`,u.id)
    :q('SELECT subject_id,class_id,section_id FROM teaching WHERE teacher_id=?',u.id);
  const set=k=>new Set(rows.map(r=>r[k]).filter(x=>x!=null));
  return{u,subjects:set('subject_id'),classes:set('class_id'),sections:set('section_id'),pairs:rows};
}
function sees(c,a){
  if(c.admin)return true;const t=a.target_id,r=c.u.role;
  return a.audience==='all'||(a.audience==='students'&&r==='student')||(a.audience==='teachers'&&r==='teacher')||
    (a.audience==='class'&&c.classes.has(t))||(a.audience==='section'&&c.sections.has(t))||(a.audience==='subject'&&c.subjects.has(t))||(a.audience==='teacher'&&t===c.u.id);
}
function notify(annId){
  const a=one('SELECT * FROM announcements WHERE id=?',annId);
  const nid=run('INSERT INTO notifications(title,body,category) VALUES(?,?,?)',a.title,a.body.slice(0,200),a.category).lastInsertRowid;
  for(const u of q('SELECT id,role FROM users WHERE active=1'))if(sees(ctx(u),a))run('INSERT INTO notification_recipients(notification_id,user_id) VALUES(?,?)',nid,u.id);
}
function examSees(c,e){
  if(c.admin)return true;
  if(c.u.role==='student'){const s=one('SELECT class_id,section_id FROM students WHERE user_id=?',c.u.id);
    return s&&e.class_id===s.class_id&&(!e.section_id||e.section_id===s.section_id)&&(!e.subject_id||c.subjects.has(e.subject_id))}
  return c.pairs.some(p=>p.class_id===e.class_id&&(!e.section_id||p.section_id===e.section_id)&&(!e.subject_id||p.subject_id===e.subject_id));
}
function feed(u){
  const c=ctx(u),d=today();
  return{announcements:q('SELECT a.*,u.name author FROM announcements a LEFT JOIN users u ON u.id=a.created_by WHERE (?=1 OR (publish_at<=? AND (expires_at IS NULL OR expires_at>=?))) ORDER BY publish_at DESC,id DESC',u.role==='admin'?1:0,d,d).filter(a=>sees(c,a)),
    exams:q('SELECT * FROM exams ORDER BY date,time').filter(e=>examSees(c,e)),holidays:q('SELECT * FROM holidays ORDER BY date'),events:q("SELECT * FROM events WHERE status!='Cancelled' ORDER BY date")};
}
app.get('/api/feed',auth(),(req,res)=>res.json(feed(req.user)));
app.get('/api/lookups',auth(),(req,res)=>{ // names only; no private data
  const a=req.user.role==='admin';
  res.json({classes:q('SELECT * FROM classes ORDER BY name'),sections:q('SELECT * FROM sections ORDER BY class_id,name'),subjects:q('SELECT * FROM subjects ORDER BY name'),
    teachers:a?q("SELECT id,name FROM users WHERE role='teacher' AND active=1 ORDER BY name"):[]});
});

// ---- notifications ----
app.get('/api/notifications',auth(),(req,res)=>res.json(q('SELECT n.id,n.title,n.body,n.category,n.created_at,r.read_at FROM notification_recipients r JOIN notifications n ON n.id=r.notification_id WHERE r.user_id=? ORDER BY n.id DESC LIMIT 200',req.user.id)));
app.post('/api/notifications/read-all',auth(),(req,res)=>{run("UPDATE notification_recipients SET read_at=datetime('now') WHERE user_id=? AND read_at IS NULL",req.user.id);res.json({ok:1})});
app.post('/api/notifications/:id/read',auth(),(req,res)=>{run("UPDATE notification_recipients SET read_at=datetime('now') WHERE user_id=? AND notification_id=? AND read_at IS NULL",req.user.id,req.params.id);res.json({ok:1})});

// ---- attendance ----
const STATUS=['Present','Absent','Late','Leave'];
const assigned=(u,c,s,sub)=>u.role==='admin'||!!one('SELECT 1 FROM teaching WHERE teacher_id=? AND class_id=? AND section_id=? AND subject_id=?',u.id,+c,+s,+sub);
app.get('/api/teacher/assignments',auth('teacher'),(req,res)=>res.json(q(`SELECT t.id,t.class_id,t.section_id,t.subject_id,c.name class,s.name section,j.name subject,
  (SELECT COUNT(*) FROM students st JOIN users u ON u.id=st.user_id WHERE u.active=1 AND st.class_id=t.class_id AND st.section_id=t.section_id) students
  FROM teaching t JOIN classes c ON c.id=t.class_id JOIN sections s ON s.id=t.section_id JOIN subjects j ON j.id=t.subject_id WHERE t.teacher_id=? ORDER BY c.name,s.name,j.name`,req.user.id)));
app.get('/api/roster',auth('teacher','admin'),(req,res)=>{
  const{class_id,section_id,subject_id,date}=req.query;
  if(!assigned(req.user,class_id,section_id,subject_id))bad('You are not assigned to this class, section and subject',403);
  if(!DATE.test(date||''))bad('Pick a date');
  res.json(q(`SELECT u.id,u.name,st.roll_no,a.status FROM students st JOIN users u ON u.id=st.user_id LEFT JOIN attendance a ON a.student_id=u.id AND a.subject_id=? AND a.date=?
    WHERE u.active=1 AND st.class_id=? AND st.section_id=? ORDER BY st.roll_no+0,st.roll_no`,+subject_id,date,+class_id,+section_id));
});
app.post('/api/attendance',auth('teacher','admin'),(req,res)=>{
  const{class_id,section_id,subject_id,date,records}=req.body;
  if(!assigned(req.user,class_id,section_id,subject_id))bad('You are not assigned to this class, section and subject',403);
  if(!DATE.test(date||'')||date>today())bad('Date must be today or earlier');
  if(!Array.isArray(records)||!records.length)bad('No records');
  db.transaction(()=>{for(const r of records){
    if(!STATUS.includes(r.status))bad('Invalid status');
    if(!one('SELECT 1 FROM students WHERE user_id=? AND class_id=? AND section_id=?',+r.student_id,+class_id,+section_id))bad('Student is not in this class and section');
    run(`INSERT INTO attendance(student_id,subject_id,class_id,section_id,teacher_id,date,status) VALUES(?,?,?,?,?,?,?)
      ON CONFLICT(student_id,subject_id,date) DO UPDATE SET status=excluded.status,teacher_id=excluded.teacher_id`,+r.student_id,+subject_id,+class_id,+section_id,req.user.id,date,r.status)}})();
  log(req,'attendance.mark',`${class_id}/${section_id}/${subject_id} ${date} n=${records.length}`);res.json({ok:1});
});
app.get('/api/attendance',admin,(req,res)=>{
  const w=[],p=[];for(const k of['class_id','section_id','subject_id','student_id'])if(req.query[k]){w.push(`a.${k}=?`);p.push(+req.query[k])}
  if(req.query.from){w.push('a.date>=?');p.push(req.query.from)}if(req.query.to){w.push('a.date<=?');p.push(req.query.to)}
  res.json(q(`SELECT a.*,u.name student,c.name class,s.name section,j.name subject,t.name teacher FROM attendance a JOIN users u ON u.id=a.student_id JOIN classes c ON c.id=a.class_id JOIN sections s ON s.id=a.section_id JOIN subjects j ON j.id=a.subject_id LEFT JOIN users t ON t.id=a.teacher_id ${w.length?'WHERE '+w.join(' AND '):''} ORDER BY a.date DESC,a.id DESC LIMIT 500`,...p));
});
app.put('/api/attendance/:id',admin,(req,res)=>{if(!STATUS.includes(req.body.status))bad('Invalid status');
  run('UPDATE attendance SET status=? WHERE id=?',req.body.status,req.params.id);log(req,'attendance.correct',req.params.id+' '+req.body.status);res.json({ok:1})});
app.delete('/api/attendance/:id',admin,(req,res)=>{run('DELETE FROM attendance WHERE id=?',req.params.id);log(req,'attendance.delete',req.params.id);res.json({ok:1})});
const PCT=`ROUND(100.0*SUM(a.status IN('Present','Late'))/NULLIF(SUM(a.status!='Leave'),0),1)`; // Leave is excused: excluded from the denominator
app.get('/api/reports/attendance',admin,(req,res)=>{
  const G={daily:['a.date','a.date'],monthly:['substr(a.date,1,7)','substr(a.date,1,7)'],subject:['j.name','j.name'],class:["c.name||' / '||s.name","c.name||' / '||s.name"],student:['u.name||\' (\'||a.student_id||\')\'','u.name||\' (\'||a.student_id||\')\'']}[req.query.group];
  if(!G)bad('Unknown report');const w=[],p=[];if(req.query.from){w.push('a.date>=?');p.push(req.query.from)}if(req.query.to){w.push('a.date<=?');p.push(req.query.to)}
  res.json({threshold:threshold(),rows:q(`SELECT ${G[0]} label,COUNT(*) total,SUM(a.status='Present') present,SUM(a.status='Absent') absent,SUM(a.status='Late') late,SUM(a.status='Leave') leave,${PCT} pct
   FROM attendance a JOIN users u ON u.id=a.student_id JOIN classes c ON c.id=a.class_id JOIN sections s ON s.id=a.section_id JOIN subjects j ON j.id=a.subject_id ${w.length?'WHERE '+w.join(' AND '):''} GROUP BY 1 ORDER BY 1`,...p)});
});

// ---- dashboards ----
app.get('/api/dashboard',auth(),(req,res)=>{
  const u=req.user,f=feed(u),d=today(),up=a=>a.filter(x=>x.date>=d).slice(0,5);
  const base={announcements:f.announcements.slice(0,5),exams:up(f.exams),holidays:up(f.holidays),events:up(f.events),unread:one('SELECT COUNT(*) n FROM notification_recipients WHERE user_id=? AND read_at IS NULL',u.id).n};
  if(u.role==='admin'){
    const n=t=>one(`SELECT COUNT(*) n FROM ${t}`).n,teachers=one("SELECT COUNT(*) n FROM users WHERE role='teacher'").n,students=one("SELECT COUNT(*) n FROM users WHERE role='student'").n;
    const steps=[['Create classes',n('classes')>0,'classes'],['Create sections',n('sections')>0,'sections'],['Create subjects',n('subjects')>0,'subjects'],['Add teachers',teachers>0,'teachers'],
      ['Assign teachers to subjects, classes and sections',n('teaching')>0,'assignments'],['Add students',students>0,'students']].map(([label,done,to])=>({label,done,to}));
    return res.json({...base,role:'admin',counts:{students,teachers,classes:n('classes'),sections:n('sections'),subjects:n('subjects')},steps,
      today:one(`SELECT COUNT(*) total,COALESCE(SUM(status='Present'),0) present,COALESCE(SUM(status='Absent'),0) absent,COALESCE(SUM(status='Late'),0) late,COALESCE(SUM(status='Leave'),0) leave FROM attendance WHERE date=?`,d)});
  }
  if(u.role==='teacher')return res.json({...base,role:'teacher',assignments:q(`SELECT c.name class,s.name section,j.name subject,(SELECT COUNT(*) FROM students st WHERE st.class_id=t.class_id AND st.section_id=t.section_id) students FROM teaching t JOIN classes c ON c.id=t.class_id JOIN sections s ON s.id=t.section_id JOIN subjects j ON j.id=t.subject_id WHERE t.teacher_id=? ORDER BY c.name,s.name,j.name`,u.id)});
  const st=one('SELECT s.roll_no,c.name class,sc.name section FROM students s JOIN classes c ON c.id=s.class_id JOIN sections sc ON sc.id=s.section_id WHERE s.user_id=?',u.id);
  const subjects=q(`SELECT j.id,j.name,t.name teacher,(SELECT COUNT(*) FROM attendance a WHERE a.student_id=? AND a.subject_id=j.id) total,(SELECT ${PCT} FROM attendance a WHERE a.student_id=? AND a.subject_id=j.id) pct
    FROM students s JOIN teaching g ON g.class_id=s.class_id AND g.section_id=s.section_id JOIN subjects j ON j.id=g.subject_id JOIN users t ON t.id=g.teacher_id WHERE s.user_id=? ORDER BY j.name`,u.id,u.id,u.id);
  res.json({...base,role:'student',profile:{name:u.name,username:u.username,...st},subjects,threshold:threshold(),overall:one(`SELECT ${PCT} pct,COUNT(*) total FROM attendance a WHERE student_id=?`,u.id)});
});
app.get('/api/my/attendance',auth('student'),(req,res)=>res.json(q('SELECT a.date,a.status,j.name subject FROM attendance a JOIN subjects j ON j.id=a.subject_id WHERE a.student_id=? ORDER BY a.date DESC LIMIT 300',req.user.id)));

// ---- settings & audit ----
app.get('/api/settings',admin,(req,res)=>res.json(Object.fromEntries(q('SELECT * FROM settings').map(r=>[r.key,r.value]))));
app.put('/api/settings',admin,(req,res)=>{const t=+req.body.attendance_threshold;if(!(t>=0&&t<=100))bad('Threshold must be 0–100');
  run("UPDATE settings SET value=? WHERE key='attendance_threshold'",String(t));log(req,'settings.update','threshold='+t);res.json({ok:1})});
app.get('/api/audit',admin,(req,res)=>res.json(q('SELECT a.*,u.username FROM audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 300')));

app.use('/api',(req,res)=>res.status(404).json({error:'Not found'}));
app.use((e,req,res,next)=>{
  const m=String(e.code||'');
  if(m.includes('UNIQUE'))return res.status(409).json({error:'That value already exists (duplicate).'});
  if(m.includes('FOREIGNKEY'))return res.status(409).json({error:'This record is in use. Reassign or deactivate it instead of deleting; history is preserved.'});
  if(e.status)return res.status(e.status).json({error:e.message});
  console.error(e);res.status(500).json({error:'Server error'});
});
app.listen(process.env.PORT||3000,()=>console.log('SMART COLLEGE on http://localhost:'+(process.env.PORT||3000)));
