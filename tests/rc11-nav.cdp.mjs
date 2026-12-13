// Isolated local Chrome test; uses trusted mouse input and actual CDP history traversal, not Android system gestures.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pages;for(let i=0;i<40;i++){try{pages=await(await fetch('http://127.0.0.1:9311/json/list')).json();break}catch{await sleep(250)}}
const ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0,m=new Map();ws.onmessage=e=>{const x=JSON.parse(e.data);if(m.has(x.id)){m.get(x.id)(x);m.delete(x.id)}};
const c=(method,params={})=>new Promise((r,j)=>{let k=++id;m.set(k,x=>x.error?j(Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:k,method,params}))});
async function ev(expression){const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
async function wait(expr){for(let i=0;i<80;i++){if(await ev(expr))return;await sleep(100)}throw Error('TIMEOUT '+expr)}
const assert=(t,v)=>{if(!v)throw Error('FAIL '+t);console.log('PASS '+t)};
async function tap(selector){const rect=await ev(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);await c('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...rect});await c('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...rect});await sleep(800)}
async function browserBack(){const h=await c('Page.getNavigationHistory');if(h.currentIndex<1)throw Error('no prior entry');await c('Page.navigateToHistoryEntry',{entryId:h.entries[h.currentIndex-1].id});await sleep(800)}
await c('Page.enable');await c('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});await c('Page.navigate',{url:'http://127.0.0.1:8871/README.md'});await sleep(600);await c('Page.navigate',{url:'http://127.0.0.1:8871/preview/rc1/'});await wait('!!window.liliArchive&&!document.getElementById("archive-next").disabled');
await ev('window.confirmCount=0;window.confirm=()=>{confirmCount++;return false};window.alert=()=>{};document.getElementById("i-h").value="返回測試虛構家庭";syncText()');
await tap('[data-anchor=food]');await tap('[data-anchor=health]');await tap('[data-anchor=water]');
assert('real trusted bookmark clicks create exact history trail',await ev('history.state.trail.join(",")==="basic,food,health,water"&&currentAnchor==="water"'));
await browserBack();assert('browser history back water to health',await ev('currentAnchor==="health"&&history.state.trail.at(-1)==="health"'));
await browserBack();assert('consecutive browser history back health to food',await ev('currentAnchor==="food"&&history.state.trail.at(-1)==="food"'));
await browserBack();assert('third back returns to basic without exit',await ev('currentAnchor==="basic"&&confirmCount===0'));
await browserBack();await wait('history.state?.kind==="route"');assert('cancel exit returns to basic without new history',await ev('currentAnchor==="basic"&&confirmCount===1'));
const n=(await c('Page.getNavigationHistory')).entries.length;
await tap('[data-anchor=toilet]');await tap('[data-anchor=interaction]');await tap('#workflow-back');
assert('visible back button shares native navigation trail',await ev('currentAnchor==="toilet"&&history.state.trail.at(-1)==="toilet"'));
await browserBack();assert('browser back after visible back works',await ev('currentAnchor==="basic"'));
await ev('window.confirm=()=>true');await browserBack();
await wait('location.pathname==="/README.md"');
assert('confirmed exit actually leaves preview',await ev('location.pathname==="/README.md"'));
assert('draft persisted before confirmed exit',await ev('JSON.parse(localStorage.getItem("lili-report-rc1:v1:draft")).fields["i-h"]==="返回測試虛構家庭"'));
console.log('ALL RC1.1 NAV CHECKS PASSED');ws.close();