// Only run against the isolated localhost test page, with prior explicit Google consent.
// Creates fictional records; requires Chrome CDP port 9331. Never run against a real care profile.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const pages=await(await fetch('http://127.0.0.1:9331/json/list')).json();
const p=pages.find(p=>p.type==='page'&&p.url.includes('real-drive-failure.html'));
if(!p)throw Error('missing failure page');
const ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0,m=new Map();ws.onmessage=e=>{let x=JSON.parse(e.data);if(m.has(x.id)){m.get(x.id)(x);m.delete(x.id)}};
const c=(method,params={})=>new Promise(r=>{let k=++id;m.set(k,r);ws.send(JSON.stringify({id:k,method,params}))});
const ev=async(expression,userGesture=false)=>(await c('Runtime.evaluate',{expression,returnByValue:true,userGesture})).result?.result?.value;
await c('Page.bringToFront');await c('Network.enable');
for(let i=0;i<30;i++){if(await ev('!!globalThis.google?.accounts?.oauth2&&!!document.getElementById("go")?.onclick'))break;await sleep(500)}
await ev('document.getElementById("go").click()',true);
let cut=false,restored=false,prev='',passed=false;
for(let i=0;i<320;i++){
 const state=await ev('({title:document.title,phase:document.body.dataset.phase,log:document.getElementById("log").textContent})');
 if(!state)break;
 if(state.phase!==prev){console.log('PHASE',state.phase);prev=state.phase}
 
 if(state.phase==='partial-confirmed'&&!cut){await c('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await ev('document.body.dataset.cut="yes"');cut=true;console.log('CDP network offline after confirmed chunk');}
 if(state.phase==='await-network-restore'&&!restored){await c('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await ev('document.body.dataset.resume="yes"');restored=true;console.log('CDP network restored');}
 if(['PASS','FAIL'].includes(state.title)){console.log(state.log);passed=state.title==='PASS';break;}
 if(i===319)console.log('INCOMPLETE',state.log);
 await sleep(250);
}
await c('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});ws.close();if(!passed)process.exitCode=1;