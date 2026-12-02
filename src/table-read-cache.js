// Cache somente de leitura. A assinatura vem do servidor: contagem + última linha atualizada.
export function createTableReadCache(){
 const cache=new Map(),pending=new Map();
 const valid=stamp=>stamp&&Number.isInteger(stamp.count)&&stamp.count>=0;
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const copy=rows=>JSON.parse(JSON.stringify(rows));
 return{async read(key,{stamp,load}){if(pending.has(key))return copy(await pending.get(key));const task=(async()=>{const before=await stamp(),previous=cache.get(key);if(valid(before)&&previous&&equal(previous.stamp,before))return previous.rows;const rows=await load();if(valid(before))cache.set(key,{stamp:before,rows:copy(rows)});return rows})();pending.set(key,task);try{return copy(await task)}finally{if(pending.get(key)===task)pending.delete(key)}},clear(){cache.clear()}};
}
