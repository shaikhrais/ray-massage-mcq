import {DatabaseSync} from 'node:sqlite';
import {readFile,cp,mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),temp=await mkdtemp(join(tmpdir(),'rmt-paper-test-')),db=new DatabaseSync(':memory:');
const originalFetch=globalThis.fetch,originalCwd=process.cwd();
const sha=s=>createHash('sha256').update(s).digest('hex');
try {
 await cp(join(root,'server'),join(temp,'server'),{recursive:true});await cp(join(root,'questions.json'),join(temp,'questions.json'));
 db.exec(await readFile(join(root,'server/schema.sql'),'utf8'));
 const seed=JSON.parse(await readFile(join(root,'server/seed.json'),'utf8')),paper=JSON.parse(await readFile(join(root,'server/imported-exams/rmt-practice-150-dec2026.json'),'utf8'));
 assert.equal(paper.questions.length,150);assert.equal(new Set(paper.questions.map(q=>q.id)).size,150);
 for(const [i,q] of paper.questions.entries()){assert.equal(q.id,i+1);assert.equal(q.options.length,4);assert.match(q.answer,/^[ABCD]$/);assert.ok(q.explanation.length>10)}
 assert.deepEqual(paper.questions.filter(q=>q.question.startsWith('[Source wording incomplete]')).map(q=>q.id),[54,101,132]);
 db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?,?)').run(seed.teacher.id,'teacher@test.invalid','Teacher fixture','teacher','keep-salt','keep-hash',1);
 db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?,?)').run('student','student@test.invalid','Student fixture','student','s','h',1);
 db.prepare('INSERT INTO classes VALUES(?,?,?,?)').run(seed.class.id,seed.teacher.id,'Keep class','keep-code');
 db.prepare('INSERT INTO enrollments VALUES(?,?)').run('student',seed.class.id);
 const oldQuestions=[{id:1,question:'Keep original question',options:['A','B','C','D'],answer:'C',explanation:'Keep original key'}];
 for(const id of ['quiz-1','treatment-review4','custom-existing-exam'])db.prepare('INSERT INTO exams VALUES(?,?,?,?,?,?)').run(id,'Keep '+id,JSON.stringify(oldQuestions),seed.teacher.id,1,1);
 db.prepare('INSERT INTO attempts VALUES(?,?,?,?)').run('old-attempt','student',seed.class.id,1);
 db.prepare('INSERT INTO attempt_exams VALUES(?,?)').run('old-attempt','quiz-1');
 db.prepare('INSERT INTO submissions VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('old-submission','old-attempt','student',seed.class.id,'Student fixture',1,1,'{"1":"C"}','{"1":"C"}',1,100);
 db.prepare('INSERT INTO submission_marks VALUES(?,?,?)').run('old-submission','[1]','[1]');
 db.prepare('INSERT INTO study_materials VALUES(?,?,?,?,?,?,?,?)').run('material',seed.class.id,seed.teacher.id,'Keep material','content','',1,1);
 const tables=['users','classes','enrollments','exams','attempts','attempt_exams','submissions','submission_marks','study_materials'];
 const before=Object.fromEntries(tables.map(t=>[t,db.prepare('SELECT * FROM '+t).all().map(r=>({...r}))]));
 globalThis.fetch=async (url,options={})=>{
  const p=new URL(url).pathname;
  if(p.endsWith('/d1/database'))return Response.json({success:true,result:[{name:'ray-massage-mcq-accounts',uuid:'fixture-db'}]});
  assert.match(p,/\/d1\/database\/fixture-db\/query$/);const {sql,params=[]}=JSON.parse(options.body);const stmt=db.prepare(sql),isRead=/^\s*(SELECT|PRAGMA)/i.test(sql);
  if(isRead)stmt.all(...params);else stmt.run(...params);
  return Response.json({success:true,result:[{success:true}]});
 };
 process.env.CLOUDFLARE_ACCOUNT_ID='fixture-account';process.env.CLOUDFLARE_API_TOKEN='fixture-token';process.chdir(temp);
 await import(pathToFileURL(join(temp,'server/prepare-cloudflare.mjs')).href+'?test=1');
 await import(pathToFileURL(join(temp,'server/prepare-cloudflare.mjs')).href+'?test=2');
 for(const t of tables)for(const old of before[t])assert.deepEqual({...db.prepare('SELECT * FROM '+t+' WHERE '+(t==='enrollments'?'student_id':t==='attempt_exams'?'attempt_id':t==='submission_marks'?'submission_id':'id')+'=?').get(old.id||old.student_id||old.attempt_id||old.submission_id)},old,'Existing '+t+' row changed');
 const inserted=db.prepare('SELECT * FROM exams WHERE id=?').get(paper.id);assert.deepEqual(JSON.parse(inserted.questions),paper.questions);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM exams WHERE id=?').get(paper.id).n,1);
 const workerText=(await readFile(join(root,'server/worker.js'),'utf8')).replace('__QUESTION_BANK__',JSON.stringify(oldQuestions));
 const worker=(await import('data:text/javascript;base64,'+Buffer.from(workerText).toString('base64'))).default;
 const token='a'.repeat(64);db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(token),'student',Date.now()+1000000);
 function prepare(sql){let params=[];return {bind(...p){params=p;return this},async first(){return db.prepare(sql).get(...params)||null},async all(){return {results:db.prepare(sql).all(...params)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...params).changes)}}}}};
 const env={DB:{prepare,async batch(stmts){const results=[];db.exec('BEGIN');try{for(const s of stmts)results.push(await s.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}}};
 async function api(path,data){const response=await worker.fetch(new Request('https://quiz.test'+path,{method:data===undefined?'GET':'POST',headers:{Cookie:'quiz_session='+token,Origin:'https://quiz.test','Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})}),env,{});const result=await response.json();assert.ok(response.ok,JSON.stringify(result));return result}
 const quiz=await api('/api/quiz?examId='+paper.id);assert.equal(quiz.questions.length,150);assert.ok(quiz.questions.every(q=>!('answer' in q)&&!('explanation' in q)));
 assert.equal((await api('/api/quiz?examId=quiz-1')).questions[0].question,'Keep original question');
 const attempt=await api('/api/attempt',{examId:paper.id});assert.equal(attempt.examId,paper.id);
 const clientId='test-client-123';await api('/api/attempts/'+attempt.id+'/state',{action:'resume',clientId});
 const result=await api('/api/submissions',{attemptId:attempt.id,clientId,answers:Object.fromEntries(paper.questions.map(q=>[q.id,q.answer])),bookmarks:[1,150],favourites:[54]});
 assert.equal(result.submission.score,150);assert.equal(result.submission.total,150);assert.equal(result.questions.length,150);assert.ok(result.questions[0].explanation);assert.deepEqual(result.submission.bookmarks,[1,150]);assert.deepEqual(result.submission.favourites,[54]);
 assert.equal((await api('/api/submissions/'+result.submission.id)).submission.exam_id,paper.id);
 assert.ok((await api('/api/exams')).exams.some(e=>e.id===paper.id&&e.question_count===150));
 assert.equal(db.prepare('SELECT score FROM submissions WHERE id=?').get('old-submission').score,1);
 console.log('PASS: idempotent import preserves existing quizzes, keys, accounts, progress, submissions, marks and materials; 150-question fetch, protected answers, attempt, grading and review work');
}finally{globalThis.fetch=originalFetch;process.chdir(originalCwd);db.close();await rm(temp,{recursive:true,force:true})}
