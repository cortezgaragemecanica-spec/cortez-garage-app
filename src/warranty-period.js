import{shopDate}from'./sector-unification.js?v=20261126-2';
const day=value=>{const text=shopDate(value);if(!/^\d{4}-\d{2}-\d{2}$/.test(text))return null;const number=Date.parse(text+'T12:00:00Z');return Number.isFinite(number)&&new Date(number).toISOString().slice(0,10)===text?number:null};
export function warrantyRows(orders,today=new Date()){
 const now=day(today);if(now===null)return[];
 return(orders||[]).filter(order=>order.status==='Entregue'&&!order.projectionOnly).map(order=>{
  const delivered=order.deliveredAt||order.closingReceipt?.closedAt,start=delivered?day(delivered):null;
  if(start===null||start>now)return null;
  const elapsed=Math.round((now-start)/86400000),expires=new Date(start+90*86400000).toISOString().slice(0,10),services=(order.budget?.services||[]).filter(item=>!item.refused),mechanics=[...new Set(services.map(item=>item.mechanic||order.mechanic).filter(Boolean))];
  return{order,delivered:shopDate(delivered),expires,daysRemaining:Math.max(0,90-elapsed),expired:elapsed>90,mechanics:mechanics.join(', ')||order.mechanic||'Não informado',km:order._saveBaseline?.dados_extras?.vehicle?.km??order.vehicle?.km,key:order.id+':'+expires,services:services.map(item=>item.description).filter(Boolean).join('; ')};
 }).filter(Boolean).sort((a,b)=>a.expires.localeCompare(b.expires));
}
