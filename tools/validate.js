const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','src','data.js'),'utf8');
const {TOPICS,QUESTIONS}=new Function(src+'\nreturn {TOPICS,QUESTIONS};')();
let errs=[];
const tids=new Set(TOPICS.map(t=>t.id));
const ids=new Set();
let s=0,m=0;const byTopic={};
QUESTIONS.forEach((q,i)=>{
  if(ids.has(q.id))errs.push('dup id '+q.id); ids.add(q.id);
  if(!tids.has(q.t))errs.push('topic '+q.id+' '+q.t);
  if(!['s','m'].includes(q.k))errs.push('kind '+q.id);
  if(q.o.length!==q.e.length)errs.push('o/e length '+q.id);
  if(q.o.length!==3)errs.push('option count (exam format = 3) '+q.id+' '+q.o.length);
  if(q.a.some(x=>x<0||x>=q.o.length))errs.push('answer range '+q.id);
  if(q.k==='s'&&q.a.length!==1)errs.push('single w/ '+q.a.length+' answers '+q.id);
  if(q.k!=='s')errs.push('exam format = one correct answer (k must be s) '+q.id);
  if(new Set(q.o).size!==q.o.length)errs.push('dup options '+q.id);
  if(!q.s)errs.push('no source '+q.id);
  q.k==='s'?s++:m++;
  byTopic[q.t]=(byTopic[q.t]||0)+1;
});
console.log('questions',QUESTIONS.length,'single',s,'multi',m,'multi%',Math.round(100*m/QUESTIONS.length));
console.log(byTopic);
console.log(errs.length?errs:'no errors');
// answer-position balance for singles (before shuffle)
const pos={};QUESTIONS.filter(q=>q.k==='s').forEach(q=>pos[q.a[0]]=(pos[q.a[0]]||0)+1);console.log('single correct index (pre-shuffle):',pos);
