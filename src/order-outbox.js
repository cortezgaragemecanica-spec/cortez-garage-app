const copy=value=>JSON.parse(JSON.stringify(value));
const unique=()=>globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random();
export function createIndexedOrderMirror(indexedDB=globalThis.indexedDB){
 let opened;
 const open=()=>opened||=(new Promise((resolve,reject)=>{if(!indexedDB)return reject(new Error('IndexedDB indisponível'));const request=indexedDB.open('cortez-order-outbox-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'key'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)}));
 const transaction=async(mode,operation)=>{const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('drafts',mode),store=tx.objectStore('drafts');let result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Rascunho não gravado'));operation(store,value=>result=value)})};
 return{put:entry=>transaction('readwrite',store=>store.put(entry)),list:()=>transaction('readonly',(store,done)=>{const req=store.getAll();req.onsuccess=()=>done(req.result)}),change:(key,revision,update)=>transaction('readwrite',(store,done)=>{const req=store.get(key);req.onsuccess=()=>{if(req.result?.revision!==revision)return done(false);const next=update(req.result);if(next)store.put(next);else store.delete(key);done(true)}})};
}
export function createOrderOutbox({storage,mirror,namespace,writer=unique(),notify=()=>{}}){
 const prefix='cortez-order-draft-v1:'+encodeURIComponent(namespace)+':',memory=new Map(),inflight=new Set();
 const local=key=>{try{return JSON.parse(storage?.getItem(key)||'null')}catch{return null}};
 const run=promise=>{inflight.add(promise);promise.finally(()=>inflight.delete(promise)).catch(()=>{});return promise};
 const all=async()=>{await Promise.allSettled([...inflight]);const entries=new Map();const add=entry=>{if(!entry?.key?.startsWith(prefix))return;const previous=entries.get(entry.key);if(!previous||entry.savedAt>=previous.savedAt)entries.set(entry.key,entry)};try{for(const entry of await mirror?.list()||[])add(entry)}catch{}try{for(let i=0;i<(storage?.length||0);i++){const key=storage.key(i);if(key?.startsWith(prefix))add(local(key))}}catch{}for(const entry of memory.values())add(entry);return [...entries.values()].sort((a,b)=>a.savedAt.localeCompare(b.savedAt))};
 const stage=(order,kind='values')=>{
  if(!order?.id)throw new Error('A O.S. precisa de identificação para preservar o rascunho.');
  const key=prefix+encodeURIComponent(order.sourceSector||'mecanica')+':'+order.id+':'+kind+':'+writer,entry={key,account:namespace,revision:unique(),kind,order:copy(order),savedAt:new Date().toISOString(),state:'pending',error:''};const previous=memory.get(key)||local(key);if(previous?.order?._draftEditedAt>order._draftEditedAt)return Promise.resolve(copy(entry));memory.set(key,entry);
  let written=false;try{storage.setItem(key,JSON.stringify(entry));written=true}catch{}
  notify();return run((async()=>{try{await mirror?.put(entry);if(mirror)written=true}catch{}if(!written)throw new Error('Não foi possível preservar o rascunho neste aparelho. Libere espaço antes de continuar.');return copy(entry)})());
 };
 const change=async(entry,update)=>{if(!entry.key?.startsWith(prefix))return false;const current=local(entry.key)||memory.get(entry.key);if(current?.revision===entry.revision){const next=update(copy(current));if(next){memory.set(entry.key,next);try{storage?.setItem(entry.key,JSON.stringify(next))}catch{}}else{memory.delete(entry.key);try{storage?.removeItem(entry.key)}catch{}}}try{await mirror?.change(entry.key,entry.revision,update)}catch{}notify()};
 return{stage,list:all,confirm:entry=>change(entry,()=>null),fail:(entry,error)=>change(entry,current=>({...current,state:error?.code==='ORDER_CONFLICT'?'conflict':'error',error:String(error?.message||error),conflicts:copy(error?.conflicts||[]),serverRow:error?.serverRow?copy(error.serverRow):null})),remove:entry=>change(entry,()=>null)};
}
