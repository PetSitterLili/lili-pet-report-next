// Run only in a fresh local browser profile with a local copy of the preview/rc1 directory. All data is synthetic.
// Test only with an isolated localhost profile and synthetic records; never use production data.
// Isolated localhost only: fresh Chrome profile, no real data or account.
// Run only with a fresh isolated Chrome profile and local HTTP server; uses fictional records.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let endpoint;
for(let n=0;n<40;n++){try{endpoint=await (await fetch('http://127.0.0.1:'+ (process.env.CDP_PORT||'9253') +'/json/list')).json();break;}catch{await sleep(200)}}
if(!endpoint)throw Error('Chrome unavailable');
const ws=new WebSocket(endpoint.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
let seq=0,pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){let [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(Error(JSON.stringify(m.error))):r(m.result);}};
function c(method,params={}){return new Promise((r,j)=>{let id=++seq;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}));});}
async function ev(expression){let r=await c('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
async function waitFor(expr){for(let i=0;i<80;i++){if(await ev(expr))return;await sleep(200)}throw Error('TIMEOUT '+expr+' '+await ev('document.getElementById("archive-panel").innerText'))}
function assert(label,v){if(!v)throw Error('FAIL '+label);console.log('PASS '+label)}
async function clickText(label){await ev(`[...document.querySelectorAll('#archive-panel button')].find(b=>b.textContent===${JSON.stringify(label)}).click()`);await waitFor('!document.getElementById("archive-next").disabled')}
await c('Page.enable');
await c('Page.navigate',{url:new URL('/README.md',process.env.TEST_URL).href});
await sleep(500);
await ev(`(async()=>{localStorage.setItem('lili-report-next:v1:draft','formal-sentinel');const db=await new Promise((ok,no)=>{let q=indexedDB.open('LiliReportNext_V1',1);q.onupgradeneeded=()=>q.result.createObjectStore('state');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});await new Promise((ok,no)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put('formal-db-sentinel','draft');tx.oncomplete=ok;tx.onabort=no;});db.close();await caches.open('lili-report-shell-formal-sentinel');})()`);
await c('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});await c('Page.navigate',{url:process.env.TEST_URL||'http://127.0.0.1:8813/index.html'});await waitFor('!!window.liliArchive&&!document.getElementById("archive-next").disabled');
await ev('window.alert=()=>{};window.confirm=()=>true');
assert('new archive UI and mobile fit',await ev('document.querySelector("#archive-family")&&document.documentElement.scrollWidth<=innerWidth+1'));
await ev('document.getElementById("archive-family-name").value="測試甲家";document.getElementById("archive-pet-names").value="測試甲、測試乙"');
await clickText('建立家庭');await waitFor('!!document.querySelector("#archive-start")');
await ev('document.getElementById("archive-start").value="2026-12-13";document.getElementById("archive-end").value="2026-12-18";document.getElementById("archive-expected").value="5"');
await clickText('建立週期');await waitFor('!!document.querySelector("#archive-visit-date")');
await ev('document.getElementById("archive-visit-date").value="2026-12-14";document.getElementById("archive-visit-label").value="早"');
await clickText('建立新趟次');await waitFor('!!liliEditor.context()');
const a=await ev('liliEditor.context()');
assert('visit uses chosen date and family',await ev('document.getElementById("i-h").value==="測試甲家"&&document.getElementById("i-h").readOnly&&document.querySelector(".h-date").innerText.includes("2026/12/14 早")'));
await ev('document.querySelector(".poop-n").value="2";document.querySelector("input[name=appetite][value=少量進食]").click();document.getElementById("med-feed").click();document.querySelector("[data-pets-for=med-feed] input").click();syncText()');
await ev(`(async()=>{const canvas=document.createElement('canvas');canvas.width=16;canvas.height=16;canvas.getContext('2d').fillRect(0,0,16,16);const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'test.png',{type:'image/png'}));const input=document.querySelector('input[data-id=p1]');input.files=dt.files;pv(input);await Promise.allSettled([...pendingPhotos]);})()`);
await sleep(2300);
assert('idle save includes photos and pet assignments',await ev(`liliArchive.store.get('visits',${JSON.stringify(a.id)}).then(v=>v.draft.stoolGroups[0].count==="2"&&!!v.photos.p1&&v.draft.health.medical[0].petRefs[0].petId)`));
await ev('document.getElementById("archive-next").click()');await waitFor('!document.getElementById("archive-next").disabled&&!liliEditor.context()');
assert('switch keeps previous unsynced visit',await ev(`liliArchive.store.get('visits',${JSON.stringify(a.id)}).then(v=>!!v.photos.p1&&v.draft.stoolGroups[0].count==="2")`));
assert('new buffer is empty',await ev('document.getElementById("i-h").value===""&&!document.querySelector("input[data-id=p1]").parentElement.querySelector("img").getAttribute("src")'));
await ev('document.getElementById("archive-visit-date").value="2026-12-14";document.getElementById("archive-visit-label").value="晚"');
await clickText('建立新趟次');await waitFor('!!liliEditor.context()');
const b=await ev('liliEditor.context()');assert('same date different visit IDs',a.id!==b.id);
await ev('document.querySelector(".poop-n").value="0";syncText();document.getElementById("archive-complete").click()');
await waitFor('!document.getElementById("archive-next").disabled');
assert('complete generates and archives three actual reports',await ev(`liliArchive.store.get('visits',${JSON.stringify(b.id)}).then(v=>v.status==="completed"&&[1,2,3].every(n=>v.reports[n] instanceof Blob&&v.reports[n].size>10000))`));
const before=await ev(`liliArchive.store.get('visits',${JSON.stringify(b.id)}).then(v=>v.revision)`);
await c('Page.reload');await waitFor('!!window.liliArchive&&!document.getElementById("archive-next").disabled');await ev('window.alert=()=>{};window.confirm=()=>true');await sleep(2300);
assert('reload keeps report blobs and revision unchanged',await ev(`liliArchive.store.get('visits',${JSON.stringify(b.id)}).then(v=>v.revision===${before}&&!!v.reports[1]&&document.getElementById("dl-1").classList.contains("active"))`));
assert('summary includes explicit zero only for completed visit',await ev('document.getElementById("archive-summary").textContent.includes("未觀察到便便")&&document.getElementById("archive-summary").textContent.includes("已完成 1 / 5 趟")'));
await clickText('繼續照護');await waitFor(`liliEditor.context()?.id===${JSON.stringify(a.id)}`);
assert('restore old photo and no cross-visit data',await ev('document.querySelector(".poop-n").value==="2"&&!!document.querySelector("input[data-id=p1]").parentElement.querySelector("img").getAttribute("src")&&readHealth().medical[0].pets[0]==="測試甲"'));
await c('Emulation.setDeviceMetricsOverride',{width:360,height:800,deviceScaleFactor:2,mobile:true});
assert('360px archive UI fit',await ev('document.documentElement.scrollWidth<=innerWidth+1'));

await ev('document.getElementById("archive-next").click()');await waitFor('!document.getElementById("archive-next").disabled&&!liliEditor.context()');
await ev('document.getElementById("i-h").value="未歸屬測試";document.getElementById("i-f").value="舊暫存不要遺失";syncText()');
await ev('document.getElementById("archive-next").click()');await waitFor('!document.getElementById("archive-next").disabled');
assert('unassigned draft not silently cleared',await ev('document.getElementById("i-f").value==="舊暫存不要遺失"&&document.querySelector(".archive-status").textContent.includes("未歸屬")'));
await ev('document.getElementById("archive-family-name").value="測試乙家";document.getElementById("archive-pet-names").value="乙寶"');await clickText('建立家庭');
await ev('document.getElementById("archive-start").value="2026-12-13";document.getElementById("archive-end").value="2026-12-18"');await clickText('建立週期');
await ev('document.getElementById("archive-visit-date").value="2026-12-14";document.getElementById("archive-adopt").checked=true');await clickText('建立新趟次');await waitFor('!!liliEditor.context()');
const d=await ev('liliEditor.context()');
assert('explicit adoption into different family',d.familyId!==a.familyId&&await ev('document.getElementById("i-h").value==="測試乙家"&&document.getElementById("i-f").value==="舊暫存不要遺失"'));
assert('no prior family photo or medicine leakage',await ev('!document.querySelector("input[data-id=p1]").parentElement.querySelector("img").getAttribute("src")&&readHealth().medical.length===0'));
await ev('window.originalRender=html2canvas;window.html2canvas=async()=>{throw Error("test render unavailable")};document.getElementById("archive-complete").click()');await waitFor('!document.getElementById("archive-next").disabled');
assert('render failure still saves structured record and marks pending',await ev(`liliArchive.store.get('visits',${JSON.stringify(d.id)}).then(v=>v.status==="completed"&&v.renderState==="pending-render"&&v.draft.fields["i-f"]==="舊暫存不要遺失")`));
await ev('window.html2canvas=window.originalRender;document.getElementById("archive-complete").click()');await waitFor('!document.getElementById("archive-next").disabled');
assert('retry completes all three reports',await ev(`liliArchive.store.get('visits',${JSON.stringify(d.id)}).then(v=>v.renderState==="ready"&&[1,2,3].every(n=>v.reports[n]?.size>10000))`));
assert('families remain isolated',await ev(`Promise.all([liliArchive.store.visitsFor(${JSON.stringify(a.familyId)}),liliArchive.store.visitsFor(${JSON.stringify(d.familyId)})]).then(([x,y])=>x.length===2&&y.length===1&&x.every(v=>v.familyId!==y[0].familyId))`));

await waitFor('!!navigator.serviceWorker.controller');
assert('static shell cached',await ev('caches.keys().then(k=>k.some(x=>x.startsWith("lili-report-rc1-shell-")))'));
const revBefore=await ev('liliEditor.context()');
await c('Network.enable');await c('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
await c('Page.reload');await waitFor('!!window.liliArchive&&!document.getElementById("archive-next").disabled');
assert('offline reload retains current visit',await ev(`liliEditor.context()?.id===${JSON.stringify(revBefore.id)}&&navigator.onLine===false`));
await ev('window.alert=()=>{};window.confirm=()=>true;document.getElementById("i-m").value="離線補記";syncText()');
await sleep(2300);
assert('offline editor saves history',await ev(`liliArchive.store.get("visits",${JSON.stringify(revBefore.id)}).then(v=>v.draft.fields["i-m"]==="離線補記")`));
assert('cache excludes Drive and auth requests',await ev('(async()=>{for(const n of await caches.keys()){for(const req of await (await caches.open(n)).keys()){if(req.url.includes("googleapis.com/drive")||req.url.includes("accounts.google.com"))return false}}return true})()'));
await c('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});

await ev('document.getElementById("archive-next").click()');await waitFor('!document.getElementById("archive-next").disabled&&!liliEditor.context()');
await ev(`(async()=>{const store=liliArchive.store,local=await store.get('visits',${JSON.stringify(d.id)}),remote=structuredClone(local);remote.revision++;remote.draft.fields['i-m']='雲端虛構比較版本';await store.resolveVisit({local,remote,choice:'remote',head:{hash:'a'.repeat(64),payloadHash:'b'.repeat(64),remoteRevision:remote.revision}})})()`);
await c('Page.reload');await waitFor('!!window.liliArchive&&!document.getElementById("archive-next").disabled');
assert('version backup panel visible after reload',await ev('document.getElementById("archive-conflicts").textContent.includes("版本備存（1）")'));
await ev('document.querySelector("#archive-conflicts details").open=true');
await clickText('查看備存');
assert('both saved versions visible with clear labels',await ev('document.getElementById("archive-conflicts").textContent.includes("原本機版本")&&document.getElementById("archive-conflicts").textContent.includes("原雲端版本")&&document.getElementById("archive-conflicts").textContent.includes("雲端虛構比較版本")&&document.getElementById("archive-conflicts").textContent.includes("離線補記")'));
assert('backup includes download action',await ev('[...document.querySelectorAll("#archive-conflicts button")].some(b=>b.textContent==="下載兩份備存")'));
assert('backup comparison 360px no horizontal overflow',await ev('document.documentElement.scrollWidth<=innerWidth+1'));
assert('backup is not counted as duplicate visit',await ev(`liliArchive.store.visitsFor(${JSON.stringify(d.familyId)},${JSON.stringify(d.periodId)}).then(v=>v.length===1)`));
assert('preview clearly labeled and cloud unavailable',await ev('document.title.includes("RC1")&&document.body.textContent.includes("手機體驗版")&&[...document.querySelectorAll("button")].find(b=>b.textContent==="連接 Google Drive").hidden&& !globalThis.google?.accounts?.oauth2'));
assert('formal local storage sentinel unchanged',await ev('localStorage.getItem("lili-report-next:v1:draft")==="formal-sentinel"'));
assert('formal IndexedDB sentinel unchanged',await ev(`(async()=>{const db=await new Promise((ok,no)=>{const q=indexedDB.open('LiliReportNext_V1',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});const row=await new Promise((ok,no)=>{const q=db.transaction('state').objectStore('state').get('draft');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});db.close();return row==='formal-db-sentinel'})()`));
assert('formal cache untouched and separate preview storage',await ev('(async()=>{const keys=await caches.keys(),dbs=(await indexedDB.databases()).map(x=>x.name);return keys.includes("lili-report-shell-formal-sentinel")&&keys.includes("lili-report-rc1-shell-1")&&dbs.includes("LiliReportRC1_Working")&&dbs.includes("LiliReportRC1_History")})()'));
console.log('ALL RC1 UI AND STORAGE ISOLATION CHECKS PASSED');ws.close();