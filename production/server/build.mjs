import {mkdir,readFile,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});const explanations=JSON.parse(await readFile('server/explanations.json','utf8'));const bank=JSON.parse(await readFile('questions.json','utf8')).map(q=>({...q,explanation:explanations[q.id]}));await writeFile('dist/index.html',await readFile('index.html'));await writeFile('dist/favicon.svg',await readFile('favicon.svg'));await writeFile('dist/sw.js',await readFile('sw.js')); let worker=await readFile('server/worker.js','utf8');await writeFile('dist/_worker.js',worker.replace('__QUESTION_BANK__',JSON.stringify(bank)));await writeFile('dist/_routes.json',JSON.stringify({version:1,include:['/*'],exclude:[]}));console.log('Built quiz with server-only answer key and account API');
import {cp} from 'node:fs/promises';
const viewerModules=process.env.VIEWER_NODE_MODULES;
if(!viewerModules)throw Error('VIEWER_NODE_MODULES must point to the installed viewer dependencies');
await mkdir('dist/vendor',{recursive:true});
for(const name of ['pdf.min.mjs','pdf.worker.min.mjs'])await cp(`${viewerModules}/pdfjs-dist/build/${name}`,`dist/vendor/${name}`);
for(const name of ['cmaps','standard_fonts','wasm'])await cp(`${viewerModules}/pdfjs-dist/${name}`,`dist/vendor/${name}`,{recursive:true});
await cp(`${viewerModules}/pdfjs-dist/LICENSE`,'dist/vendor/pdfjs-LICENSE');
await cp(`${viewerModules}/mammoth/mammoth.browser.min.js`,'dist/vendor/mammoth.browser.min.js');
await cp(`${viewerModules}/mammoth/LICENSE`,'dist/vendor/mammoth-LICENSE');
console.log('Bundled PDF canvas and Word text viewers without download toolbars');

await cp('assets/exam-assets','dist/exam-assets',{recursive:true});
