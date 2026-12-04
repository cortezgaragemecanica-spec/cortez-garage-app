import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/mechanic-commissions.js',import.meta.url),'utf8').split('\n').filter(line=>!line.startsWith('import')).join('\n');
test('Gustavo vê somente piso semanal, sem totais, vales, itens ou confirmação',()=>{
 const content={innerHTML:''};
 const context={document:{querySelector:selector=>selector==='#content'?content:null},getCurrentUser:()=>({email:'gust.ribas@hotmail.com'}),agendaMechanicForCurrentUser:()=> 'Gustavo',hasSaturdaySchedule:()=>true,onUiUpdated(){},addEventListener(){}};vm.createContext(context);vm.runInContext(source,context);context.render({mechanic:'Gustavo',weekStart:'2026-11-30',weekEnd:'2026-12-05',generated:2468.99,total:1999.77,advances:469.22,canConfirm:true,items:[{amount:2468.99,service:'Serviço privado'}]});assert.match(content.innerHTML,/1.100,00/);assert.doesNotMatch(content.innerHTML,/2.468|1.999|469,22|Serviço privado|confirmMechanicCommission|Comissão gerada|A receber/);
});
test('proprietário conserva valores calculados e Fábio conserva consulta existente',()=>{
 for(const [email,mechanic]of [['cortezgaragemecanica@gmail.com','Gustavo'],['fabiomaier19850901@gmail.com','Fabio']]){const content={innerHTML:''},context={document:{querySelector:s=>s==='#content'?content:null},getCurrentUser:()=>({email}),agendaMechanicForCurrentUser:()=>mechanic,hasSaturdaySchedule:()=>true,onUiUpdated(){},addEventListener(){}};vm.createContext(context);vm.runInContext(source,context);context.render({mechanic,total:987.65,items:[]});assert.match(content.innerHTML,/987,65/);assert.match(content.innerHTML,/Comissão gerada/)}
});
test('consulta do Gustavo não solicita os valores reais ao servidor',async()=>{
 const api=fs.readFileSync(new URL('../src/supabase.js',import.meta.url),'utf8'),line=api.split('\n').find(l=>l.startsWith('export async function readCurrentMechanicCommissions()'));let requests=0;const context={refreshSession:async()=>({access_token:'teste'}),currentEmail:()=> 'gust.ribas@hotmail.com',OWNER_EMAIL:'cortezgaragemecanica@gmail.com',clean:s=>s,agendaMechanicForCurrentUser:()=> 'Gustavo',mechanicCommissionWeekStart:()=> '2026-11-30',dateOnly:d=>d.toISOString().slice(0,10),request:async()=>{requests++;throw Error('Não deve consultar valores')},actorAcrossSectors:()=>true};vm.createContext(context);vm.runInContext(line.replace('export ',''),context);const result=await context.readCurrentMechanicCommissions();assert.equal(requests,0);assert.equal(result.floor,1100);assert.equal(result.weekEnd,'2026-12-05');assert.equal(result.items.length,0);assert.equal(result.total,undefined);
});
