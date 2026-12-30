import{shopDate}from'./sector-unification.js?v=20261126-2';
const day=value=>{const text=shopDate(value);if(!/^\d{4}-\d{2}-\d{2}$/.test(text))return null;const number=Date.parse(text+'T12:00:00Z');return Number.isFinite(number)&&new Date(number).toISOString().slice(0,10)===text?number:null};
export function engineServiceTags(services){
 const tags=new Set();
 for(const service of services||[]){
  if(service?.refused)continue;
  const text=String(service?.description||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\bmotor(?:es)?\s+(?:de\s+)?(?:arranque|partida)s?\b/g,' ');
  if(!/\bmotor(?:es)?\b|\bcabecote(?:s)?\b/.test(text))continue;
  const upper=/\b(?:parte|motor(?:es)?) (?:de |do |da )?(?:superior|cima)\b|\bcabecote(?:s)?\b/.test(text),lower=/\b(?:parte|motor(?:es)?) (?:de |do |da )?(?:baixo|inferior)\b/.test(text);
  if(upper)tags.add('Motor · parte superior');if(lower)tags.add('Motor · parte inferior');if(!upper&&!lower)tags.add('Motor');
 }
 return [...tags];
}
export function warrantyRows(orders,today=new Date()){
 const now=day(today);if(now===null)return[];
 return(orders||[]).filter(order=>order.status==='Entregue'&&!order.projectionOnly).map(order=>{
  const delivered=order.deliveredAt||order.closingReceipt?.closedAt,start=delivered?day(delivered):null;
  if(start===null||start>now)return null;
  const elapsed=Math.round((now-start)/86400000),expires=new Date(start+90*86400000).toISOString().slice(0,10),services=(order.budget?.services||[]).filter(item=>!item.refused),mechanics=[...new Set(services.map(item=>item.mechanic||order.mechanic).filter(Boolean))];
  return{order,delivered:shopDate(delivered),expires,daysRemaining:Math.max(0,90-elapsed),expired:elapsed>90,mechanics:mechanics.join(', ')||order.mechanic||'Não informado',km:order._saveBaseline?.dados_extras?.vehicle?.km??order.vehicle?.km,key:order.id+':'+expires,engineTags:engineServiceTags(services),services:services.map(item=>item.description).filter(Boolean).join('; ')};
 }).filter(Boolean).sort((a,b)=>a.expires.localeCompare(b.expires));
}
