import {assertId,assertRevision,verifyParents,reportReady} from './archive-model.mjs';
// Separate from V7 draft DB; never clears or deletes other databases or families.
export const ARCHIVE_DB='LiliReportHistory_V8';
const STORES=['families','periods','visits','queue'];
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
export function openArchive(name=ARCHIVE_DB){
 return new Promise((ok,no)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{for(const key of STORES)r.result.createObjectStore(key,{keyPath:'id'});};r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();ok(new ArchiveStore(db));};r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('歷史資料庫暫時被其他頁面使用'));});
}
export class ArchiveStore{
 constructor(db){this.db=db;}
 async tx(names,mode,work){
  const tx=this.db.transaction(names,mode),done=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=tx.onerror=()=>no(tx.error||Error('資料庫交易未完成'));});
  // Attach a handler immediately; work errors may abort before the final await.
  done.catch(()=>{});
  const stores=Object.fromEntries(names.map(k=>[k,tx.objectStore(k)]));
  try{const result=await work(stores);await done;return result;}catch(e){try{tx.abort();}catch{}try{await done;}catch{}throw e;}
 }
 get(store,id){return this.tx([store],'readonly',s=>req(s[store].get(id)));}
 list(store){return this.tx([store],'readonly',s=>req(s[store].getAll()));}
 saveFamily(family){assertId(family.id,'f');return this.tx(['families'],'readwrite',async s=>{const old=await req(s.families.get(family.id));if(family.revision!==(old?.revision||0)+1)throw Error('家庭版本衝突');await req(s.families.put(family));return family;});}
 savePeriod(period){assertId(period.id,'c');return this.tx(['families','periods','visits'],'readwrite',async s=>{if(!await req(s.families.get(period.familyId)))throw Error('找不到對應家庭');const old=await req(s.periods.get(period.id));if(period.revision!==(old?.revision||0)+1||old&&old.familyId!==period.familyId)throw Error('週期版本或家庭衝突');const visits=await req(s.visits.getAll());if(visits.some(v=>v.periodId===period.id&&(v.date<period.start||v.date>period.end)))throw Error('不能將既有照護排除在週期外');await req(s.periods.put(period));return period;});}
 saveVisit(snapshot){
  return this.tx(['families','periods','visits','queue'],'readwrite',async s=>{
   const [family,period,old,queued]=await Promise.all([req(s.families.get(snapshot.familyId)),req(s.periods.get(snapshot.periodId)),req(s.visits.get(snapshot.id)),req(s.queue.get(snapshot.id))]);
   if(!family||!period)throw Error('找不到對應家庭或週期');verifyParents(snapshot,family,period);assertRevision(old,snapshot);
   if(old?.status==='completed'&&snapshot.status!=='completed')throw Error('不能將已歸檔紀錄降回草稿');
   const state=snapshot.status==='completed'&&!reportReady(snapshot.reports)?'pending-render':'waiting';
   const saved={...snapshot,syncState:state};
   await req(s.visits.put(saved));
   await req(s.queue.put({id:saved.id,familyId:saved.familyId,periodId:saved.periodId,revision:saved.revision,state,remote:queued?.remote||null,attempts:0,updatedAt:saved.updatedAt}));
   return saved;
  });
 }
 async visitsFor(familyId,periodId){return (await this.list('visits')).filter(v=>v.familyId===familyId&&(!periodId||v.periodId===periodId));}
 async queued(){return (await this.list('queue')).filter(q=>q.state!=='synced');}
 markSync(id,revision,state,remote=null){
  if(!['waiting','syncing','synced','failed','conflict','pending-render'].includes(state))throw Error('無效同步狀態');
  return this.tx(['visits','queue'],'readwrite',async s=>{
   const [v,q]=await Promise.all([req(s.visits.get(id)),req(s.queue.get(id))]);if(!v||!q||v.revision!==revision||q.revision!==revision)return false;
   if(state==='synced'&&v.status==='completed'&&!reportReady(v.reports))throw Error('高清報告尚未完整，不能標記同步完成');
   if(remote&&(remote.familyId!==v.familyId||remote.periodId!==v.periodId||remote.visitId!==v.id||remote.revision!==revision))throw Error('雲端回傳歸檔識別碼不一致');
   if(state==='synced'&&!remote)throw Error('尚無經驗證的雲端回傳識別碼');
   await req(s.visits.put({...v,syncState:state}));await req(s.queue.put({...q,state,remote:remote||q.remote,attempts:q.attempts+(state==='syncing'?1:0)}));return true;
  });
 }
 close(){this.db.close();}
}
