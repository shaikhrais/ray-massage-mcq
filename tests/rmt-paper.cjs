const { JSDOM, VirtualConsole } = require('jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..');const html=fs.readFileSync(path.join(root,'cmto-sample-exams/index.html'),'utf8');
 const bank=JSON.parse(html.match(/const bank=(\[.*?\]); let state=/s)[1]);
 const original=JSON.parse(require('node:child_process').execFileSync('git',['show','origin/portal-rebuild:cmto-sample-exams/index.html'],{cwd:root,encoding:'utf8'}).match(/const bank=(\[.*?\]); let state=/s)[1]);
 assert.deepEqual(bank.slice(0,102),original);assert.equal(bank.length,252);
 for(let i=102;i<252;i++){assert.equal(bank[i].n,i-101);assert.equal(bank[i].opts.length,4);assert.match(bank[i].a,/^[ABCD]$/);assert.ok(bank[i].explanation)}
 assert.deepEqual(bank.filter(q=>q.incomplete).map(q=>q.n),[54,101,132]);
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM(html,{url:'http://quiz.test',runScripts:'dangerously',virtualConsole:vc});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
 const select=(id,value)=>{$(id).value=value;$(id).dispatchEvent(new w.Event('change'))};
 assert.equal(d.querySelectorAll('#map button').length,102);
 d.querySelectorAll('.choice')[1].click();$('bookmark').click();$('notes').value='keep my notes';$('notes').dispatchEvent(new w.Event('input'));
 select('paper','rmt');assert.equal(d.querySelectorAll('#map button').length,150);assert.equal($('attempted').textContent,'0/150');
 d.querySelectorAll('.choice')[1].click();$('reveal').click();assert.match($('answer').textContent,/Etiology is the cause/);
 d.querySelectorAll('#map button')[53].click();assert.match($('question').textContent,/Source wording is incomplete/);
 select('filter','wrong');assert.match($('question').textContent,/Choose another/);
 select('paper','samples');assert.equal($('notes').value,'keep my notes');assert.equal($('bookmark').textContent,'Bookmarked');
 w.close();const linked=new JSDOM(html,{url:'http://quiz.test/?paper=rmt',runScripts:'dangerously',virtualConsole:vc});assert.equal(linked.window.document.querySelectorAll('#map button').length,150);linked.window.close();
 assert.deepEqual(errors,[]);console.log('PASS: 150 questions, original 102 unchanged, explanations, incomplete flags, filters, saved progress and direct link');

})().catch(e=>{console.error(e);process.exit(1)});
