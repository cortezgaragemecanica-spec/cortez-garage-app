// Compatibilidade: comparação pura, sem monitoramento ou notificações.
const money=value=>Number(value||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const truncate=value=>{const text=String(value??'').trim()||'—';return text.length>140?`${text.slice(0,137)}…`:text};
const equal=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const itemSummary=(items,type)=>truncate((items||[]).map(item=>`${Number(item.quantity||1)}× ${item.description||'Item'}${type==='service'&&item.mechanic?` · ${item.mechanic}`:''} · ${money(item.value)}`).join('; '));

export function summarizeOrderChanges(previous,current){
  const changes=[],add=(label,before,after)=>{if(!equal(before,after))changes.push({label,before:truncate(before),after:truncate(after)})};
  add('Status',previous?.status,current?.status);
  add('Mecânico',previous?.mechanic,current?.mechanic);
  add('Reclamação',previous?.complaint,current?.complaint);
  add('Diagnóstico',previous?.diagnosis,current?.diagnosis);
  add('Observações',previous?.services,current?.services);
  add('Forma de pagamento',previous?.payment,current?.payment);
  for(const[field,label]of[['labor','Mão de obra'],['partsValue','Total de peças'],['discount','Desconto'],['total','Total da O.S.']])if(Number(previous?.[field]||0)!==Number(current?.[field]||0))changes.push({label,before:money(previous?.[field]),after:money(current?.[field])});
  if(!equal(previous?.budget?.parts,current?.budget?.parts))changes.push({label:'Peças',before:itemSummary(previous?.budget?.parts,'part'),after:itemSummary(current?.budget?.parts,'part')});
  if(!equal(previous?.budget?.services,current?.budget?.services))changes.push({label:'Serviços',before:itemSummary(previous?.budget?.services,'service'),after:itemSummary(current?.budget?.services,'service')});
  return changes
}
