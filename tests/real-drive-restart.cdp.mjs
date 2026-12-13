// Test only with an isolated localhost profile and synthetic records; never use production data.
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),base='http://127.0.0.1:9331',url='http://localhost:8765/tests/real-drive-restart.html';
async function pages(){return (await(await fetch(base+'/json/list')).json()).filter(p=>p.type==='page')}
async function session(page){
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0,m=new Map();ws.onmessage=e=>{let x=JSON.parse(e.data);if(m.has(x.id)){m.get(x.id)(x);m.delete(x.id)}};
 const c=(method,params={})=>new Promise(r=>{let k=++id;m.set(k,r);ws.send(JSON.stringify({id:k,method,params}))});
 const ev=async(expression,userGesture=false)=>(await c('Runtime.evaluate',{expression,returnByValue:true,userGesture})).result?.result?.value;
 return {ws,c,ev};
}
async function start(p){
 const s=await session(p);await s.c('Page.bringToFront');
 for(let i=0;i<40;i++){if(await s.ev('!!globalThis.google?.accounts?.oauth2&&!!document.getElementById("go")?.onclick'))break;await sleep(250)}
 await s.ev('document.getElementById("go").click()',true);return s;
}
async function poll(s,stage){
 let old='';for(let i=0;i<280;i++){const x=await s.ev('({title:document.title,phase:document.body.dataset.phase,log:document.querySelector("#log").textContent})');if(!x)throw Error('page unavailable');
 if(x.phase!==old){console.log('PHASE',x.phase);old=x.phase;}
 if(x.phase===stage||['PASS','FAIL'].includes(x.title)){console.log(x.log);return x;}await sleep(250);}
 throw Error('timeout '+stage);
}
let p=(await pages()).find(p=>p.url===url);if(!p)throw Error('test page missing');
let s=await start(p);const result=await poll(s,'confirmed-partial-close-now');
if(result.phase!=='confirmed-partial-close-now')throw Error('did not reach confirmed chunk');
const blank=await fetch(base+'/json/new?about:blank',{method:'PUT'});if(!blank.ok)throw Error('cannot retain browser');
s.ws.close();const closed=await fetch(base+'/json/close/'+p.id);if(!closed.ok)throw Error('could not close target');await sleep(500);
if((await pages()).some(x=>x.id===p.id))throw Error('old page still present');
console.log('PASS original tab actually closed');
const next=await fetch(base+'/json/new?'+url,{method:'PUT'});p=await next.json();s=await start(p);const finish=await poll(s,'ALL RESTART CHECKS PASSED');s.ws.close();if(finish.title!=='PASS')process.exitCode=1;