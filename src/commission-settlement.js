import{mechanicCommissionWeekStart}from'./mechanic-saturday.js?v=20261003-2';

const number=value=>Number(value)||0;
const text=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

export const commissionSettlementWeek=(value,mechanic='')=>mechanicCommissionWeekStart(mechanic,value);

function personIn(description,names,requiredWord){
  const normalized=` ${text(description)} `;
  if(!normalized.includes(` ${requiredWord} `)&&!(requiredWord==='comissao'&&normalized.includes(' comissoes ')))return'';
  return[...new Set(names.filter(Boolean))].sort((a,b)=>text(b).length-text(a).length).find(name=>normalized.includes(` ${text(name)} `))||'';
}

const category=row=>row.categoria||row.category;
const kind=row=>row.movimento||row.kind;
const status=row=>row.status;
const description=row=>row.descricao||row.description;
const amount=row=>number(row.valor??row.amount);
const mechanic=row=>row.mecanico||row.mechanic||'';
const dueDate=row=>row.vencimento||row.dueDate||row.criado_em||row.createdAt;
const week=row=>row.semana_inicio||row.weekStart||commissionSettlementWeek(dueDate(row),mechanic(row));
const createdAt=row=>row.criado_em||row.createdAt;
const canSettle=(payment,row)=>{
  // A dated payment is not a credit for commissions created afterwards.
  if(String(dueDate(row)).slice(0,10)>String(dueDate(payment)).slice(0,10))return false;
  if(createdAt(payment)&&createdAt(row))return Date.parse(createdAt(row))<=Date.parse(createdAt(payment));
  return true;
};

export function planMechanicCommissionSettlements(rows,names){
  const normalizedNames=new Map(names.filter(Boolean).map(name=>[text(name),name])),groups=new Map();
  const group=(name,weekStart)=>{const key=`${text(name)}|${weekStart}`;if(!groups.has(key))groups.set(key,{name,weekStart,commissions:[],payments:[]});return groups.get(key)};
  for(const row of rows){
    if(category(row)!=='Comissões')continue;const name=normalizedNames.get(text(mechanic(row)));if(!name)continue;group(name,week(row)).commissions.push(row)
  }
  for(const row of rows){
    if(category(row)!=='Fluxo de caixa'||kind(row)!=='Saída'||status(row)!=='Realizado')continue;
    const paymentPerson=personIn(description(row),names,'comissao'),advancePerson=personIn(description(row),names,'vale'),name=paymentPerson||advancePerson;if(!name)continue;
    const weekStart=commissionSettlementWeek(dueDate(row),name);
    group(name,weekStart).payments.push({row,advance:!paymentPerson})
  }
  const fullIds=[],partial=[];
  for(const entry of groups.values()){
    const allocated=new Map(),ordered=[...entry.commissions].sort((a,b)=>Number(status(b)==='Realizado')-Number(status(a)==='Realizado')||String(dueDate(a)).localeCompare(String(dueDate(b)))||String(a.id).localeCompare(String(b.id)));
    entry.payments.sort((a,b)=>String(dueDate(a.row)).localeCompare(String(dueDate(b.row)))||String(createdAt(a.row)||'').localeCompare(String(createdAt(b.row)||'')));
    for(const payment of entry.payments){
      let available=amount(payment.row);
      for(const row of ordered){
        if(available<=.009)break;
        // Vales remain an explicit advance against this week's earnings.
        if(status(row)!=='Realizado'&&!payment.advance&&!canSettle(payment.row,row))continue;
        const used=allocated.get(row.id)||0,paid=Math.min(available,Math.max(0,amount(row)-used));
        allocated.set(row.id,used+paid);available-=paid;
      }
      // Any unused balance belongs to this payment, never to future services.
    }
    for(const row of ordered){
      if(status(row)==='Realizado')continue;
      const paid=Number((allocated.get(row.id)||0).toFixed(2)),remaining=Number((amount(row)-paid).toFixed(2));
      if(paid<=.009)continue;
      if(remaining<=.009)fullIds.push(row.id);else partial.push({row,paid,remaining});
    }
  }
  return{fullIds,partial};
}
