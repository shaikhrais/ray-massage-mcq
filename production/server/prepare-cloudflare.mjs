import {readFile,writeFile,readdir} from 'node:fs/promises';
const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN;
if(!account||!token)throw Error('Cloudflare deployment credentials are missing');
async function cf(path,method='GET',data){const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/${path}`,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});const b=await r.json();if(!r.ok||!b.success)throw Error(`Cloudflare ${method} ${path.split('?')[0]} failed: ${r.status} ${b.errors?.map(e=>e.message).join('; ')}`);return b.result}
const name='ray-massage-mcq-accounts';const databases=await cf('d1/database?per_page=100');let db=databases.find(d=>d.name===name);if(!db)db=await cf('d1/database','POST',{name});const databaseId=db.uuid;
async function query(sql,params=[]){const results=await cf(`d1/database/${databaseId}/query`,'POST',{sql,params});if(results.some(x=>!x.success))throw Error('Database migration failed')}
const sql=await readFile('server/schema.sql','utf8');for(const stmt of sql.split(';').map(x=>x.trim()).filter(Boolean))await query(stmt);
const seed=JSON.parse(await readFile('server/seed.json','utf8')),t=seed.teacher,c=seed.class;
await query("INSERT OR IGNORE INTO users(id,email,name,role,password_salt,password_hash,created_at) VALUES(?,?,?,'teacher',?,?,?)",[t.id,t.email,t.name,t.salt,t.hash,Date.now()]);
await query('INSERT OR IGNORE INTO classes(id,teacher_id,name,code_hash) VALUES(?,?,?,?)',[c.id,t.id,c.name,c.codeHash]);
const explanations=JSON.parse(await readFile('server/explanations.json','utf8'));
const questions=JSON.parse(await readFile('questions.json','utf8')).map(q=>({...q,explanation:explanations[q.id]}));
await query('INSERT OR IGNORE INTO exams(id,title,questions,created_by,created_at,published) VALUES(?,?,?,?,?,1)',['quiz-1','Quiz 1 · Massage Therapy',JSON.stringify(questions),t.id,Date.now()]);
await query("INSERT OR IGNORE INTO attempt_exams(attempt_id,exam_id) SELECT id,'quiz-1' FROM attempts");
for(const filename of await readdir('server/imported-exams').catch(()=>[])){
if(!filename.endsWith('.json'))continue;const imported=JSON.parse(await readFile('server/imported-exams/'+filename,'utf8'));
await query('INSERT OR IGNORE INTO exams(id,title,questions,created_by,created_at,published) VALUES(?,?,?,?,?,1)',[imported.id,imported.title,JSON.stringify(imported.questions),t.id,Date.now()]);
await query('INSERT INTO exam_sections(exam_id,section,source_title) VALUES(?,?,?) ON CONFLICT(exam_id) DO UPDATE SET section=excluded.section,source_title=excluded.source_title',[imported.id,imported.section,imported.source_title||'']);
}
// Additional teacher accounts keep their passwords and class data on later deploys.
for(const teacher of seed.additionalTeachers||[]){
await query("INSERT OR IGNORE INTO users(id,email,name,role,password_salt,password_hash,created_at) VALUES(?,?,?,'teacher',?,?,?)",[teacher.id,teacher.email,teacher.name,teacher.salt,teacher.hash,Date.now()]);
await query("INSERT OR IGNORE INTO classes(id,teacher_id,name,code_hash) SELECT ?,id,?,? FROM users WHERE email=? AND role='teacher'",[teacher.class.id,teacher.class.name,teacher.class.codeHash,teacher.email]);
}
await query('DELETE FROM sessions WHERE expires_at < ?',[Date.now()]);await query('DELETE FROM auth_limits WHERE expires_at < ?',[Date.now()]);
await writeFile('wrangler.json',JSON.stringify({name:'ray-massage-mcq',pages_build_output_dir:'./dist',compatibility_date:'2026-12-03',d1_databases:[{binding:'DB',database_name:name,database_id:databaseId}],services:[{binding:'MAILER',service:'ray-massage-mcq-mailer'}]},null,2));console.log('Account database migrated; teacher and class initialized without replacing existing accounts');

// Remove only the reserved disposable end-to-end verification account.
const testUser="SELECT id FROM users WHERE email='quiz-system-check@testing.invalid' AND name='System Check (test)' AND role='student'";
await query(`DELETE FROM correction_summaries WHERE submission_id IN (SELECT id FROM submissions WHERE student_id IN (${testUser}))`);
await query(`DELETE FROM submission_marks WHERE submission_id IN (SELECT id FROM submissions WHERE student_id IN (${testUser}))`);
await query(`DELETE FROM attempt_redos WHERE attempt_id IN (SELECT id FROM attempts WHERE student_id IN (${testUser}))`);
await query(`DELETE FROM redo_requests WHERE student_id IN (${testUser})`);
await query(`DELETE FROM submission_feedback WHERE submission_id IN (SELECT id FROM submissions WHERE student_id IN (${testUser}))`);
await query(`DELETE FROM exam_sessions WHERE attempt_id IN (SELECT id FROM attempts WHERE student_id IN (${testUser}))`);
await query(`DELETE FROM attempt_exams WHERE attempt_id IN (SELECT id FROM attempts WHERE student_id IN (${testUser}))`);
for (const [table,column] of [['password_resets','user_id'],['sessions','user_id'],['submissions','student_id'],['attempts','student_id'],['enrollments','student_id']]) await query(`DELETE FROM ${table} WHERE ${column} IN (${testUser})`);
await query("DELETE FROM users WHERE email='quiz-system-check@testing.invalid' AND name='System Check (test)' AND role='student'");
console.log('Removed reserved system verification records');

await query('DELETE FROM password_resets WHERE expires_at < ?',[Date.now()]);
await writeFile('server/mailer.wrangler.json',JSON.stringify({name:'ray-massage-mcq-mailer',main:'mailer.js',compatibility_date:'2026-12-03',workers_dev:false,preview_urls:false,send_email:[{name:'EMAIL',allowed_sender_addresses:['noreply@15minutes-email.com']}]},null,2));
