import{normalizeOrderMoney}from'./order-money.js?v=20261203-11';
const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
const canonical=value=>{if(value===null||value===undefined||value==='')return null;if(Array.isArray(value))return value.map(canonical);if(typeof value==='object')return Object.fromEntries(Object.keys(value).sort().filter(key=>!['updatedBy','createdBy','updatedAt','atualizado_em'].includes(key)).map(key=>[key,canonical(value[key])]));return value};
export const sameOrderValue=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function planOrderPatch(base,current,desired,preceding=null){
 const changes=[],conflicts=[],patch={};
 const compare=(path,before,remote,local,previous)=>{
  if(sameOrderValue(local,before)||sameOrderValue(local,remote))return;
  const change={path,base:clone(before),remote:clone(remote),local:clone(local)};changes.push(change);
  if(!sameOrderValue(remote,before)&&!(preceding&&sameOrderValue(remote,previous)))conflicts.push(change);
  if(path.startsWith('dados_extras.')){patch.dados_extras||={...(current.dados_extras||{})};patch.dados_extras[path.slice(13)]=clone(local)}else patch[path]=clone(local);
 };
 for(const[key,value]of Object.entries(desired||{})){
  if(key==='dados_extras'){for(const[name,local]of Object.entries(value||{}))if(!['updatedBy','createdBy'].includes(name))compare('dados_extras.'+name,base?.dados_extras?.[name],current?.dados_extras?.[name],local,preceding?.dados_extras?.[name])}
  else if(!['id','numero','cliente_id','veiculo_id','atualizado_em','data_entrada'].includes(key))compare(key,base?.[key],current?.[key],value,preceding?.[key]);
 }
 if(changes.length&&desired?.dados_extras?.updatedBy)patch.dados_extras={...(patch.dados_extras||current.dados_extras||{}),updatedBy:desired.dados_extras.updatedBy};
 return{patch,changes,conflicts};
}
export function orderConflictError(conflicts,current){const error=new Error('A O.S. tem alterações diferentes em outro aparelho. Seu rascunho foi preservado. Abra Alterações pendentes para comparar as versões.');error.code='ORDER_CONFLICT';error.conflicts=conflicts;error.serverRow=clone(current);return error}
export const patchMatches=(patch,row)=>Object.entries(patch).every(([key,value])=>key==='dados_extras'?Object.entries(value).filter(([name])=>!['updatedBy','createdBy'].includes(name)).every(([name,item])=>sameOrderValue(item,row?.dados_extras?.[name])):sameOrderValue(value,row?.[key]));

export function mergeConfirmedOrder(current,submitted,confirmed){for(const[key,value]of Object.entries(confirmed)){if(key.startsWith('_')||['id','number','remoteUpdatedAt','updatedAt'].includes(key)||sameOrderValue(current[key],submitted[key]))current[key]=clone(value)}return current}
export const orderFieldMap={reclamacao:'complaint',diagnostico:'diagnosis',observacoes:'notes',avarias:'damage',mecanico:'mechanic',status:'status',mao_obra:'labor',valor_pecas:'partsValue',desconto:'discount',total:'total',pagamento:'payment',checklist:'checklist'};
export function draftInputRow(order,kind='values'){
 const row={dados_extras:{}};for(const[raw,key]of Object.entries(orderFieldMap))if(order[key]!==undefined&&(kind!=='text'||['complaint','diagnosis','notes'].includes(key))&&(kind!=='progress'||['complaint','diagnosis','notes','mechanic','status'].includes(key)))row[raw]=order[key];
 const fields=kind==='text'?['services','parts']:kind==='progress'?[]:['services','parts','budget','surchargeRate','surchargePolicy','technicalReport','warranty','warrantyPayCommissions','advance','advances','advancePayment','advanceAt'];for(const key of fields)if(order[key]!==undefined)row.dados_extras[key]=order[key];return row;
}
export function resolveDraftFields(draft,remote,choices={}){const desired=draftInputRow(draft.order,draft.kind),plan=planOrderPatch(draft.order._saveBaseline||{},remote._saveBaseline,desired),resolved=clone(remote);for(const change of plan.changes){if(plan.conflicts.some(item=>item.path===change.path)&&choices[change.path]!=='local')continue;const key=change.path.startsWith('dados_extras.')?change.path.slice(13):orderFieldMap[change.path];if(key)resolved[key]=clone(change.local)}if(draft.kind==='closing')resolved._pendingClosing=clone(draft.order._pendingClosing);return{resolved,plan}}

export function isOrderDraftConfirmed(entry,current){if(!current||entry.kind==='closing'||entry.order.id!==current.id)return false;const desired=normalizeOrderMoney(draftInputRow(entry.order,entry.kind)),base=entry.order._saveBaseline;return base?planOrderPatch(normalizeOrderMoney(base),normalizeOrderMoney(current),desired).changes.length===0:patchMatches(desired,normalizeOrderMoney(current))}
