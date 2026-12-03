import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),workflow=fs.readFileSync(new URL('../src/order-workflow.js',import.meta.url),'utf8');
test('salvamento informa sucesso somente após confirmação e informa falha ao fechamento',async()=>{
 const source=main.split(String.fromCharCode(10)).find(line=>line.includes("$('#saveOs').onclick=async()=>")).split('.onclick=')[1].trim().replace(/;$/,'');
 for(const fail of [true,false]){const button={},state={},alerts=[];let confirms=0;const context={$:selector=>selector==='#saveOs'?button:state,captureOrder(){},clearTimeout(){},viewOrder:{},liveOrder:()=>({id:'a'}),queueOrderSave:async()=>{if(fail)throw Error('Banco indisponível');confirms++},toast(){},alert:message=>alerts.push(message)};const save=vm.runInNewContext('('+source+')',context);assert.equal(await save(),!fail);assert.equal(confirms,fail?0:1);assert.equal(alerts.length,fail?1:0);assert.equal(button.disabled,false)}
});
test('fechamento interrompe falha de gravação e confirma entrega por uma única operação',async()=>{
 const source=workflow.split(String.fromCharCode(10)).find(line=>line.includes('save.onclick=async event=>')).split('save.onclick=')[1].trim();
 for(const saved of [false,true]){let deliveries=0,statusWrites=0;const order={id:'a',status:'Pronto para entrega',total:100},save={},status={value:'Pronto para entrega'},payment={value:'Pix BB'},alerts=[];const handler=vm.runInNewContext('('+source+')',{currentOrder:()=>order,alert:message=>alerts.push(message),document:{querySelector:()=>null,dispatchEvent(){}},closingTerms:()=>({cashPayment:'Pix BB',credit:null,card:null}),confirm:()=>true,save,status,payment,saveLocalOrder(){},originalSave:async()=>saved,recordOrderDelivery:async()=>{deliveries++;order.status='Entregue'},updateOrderStatus:async()=>{statusWrites++},CustomEvent:class{},money:String});await handler({preventDefault(){}});assert.equal(deliveries,saved?1:0);assert.equal(statusWrites,0);assert.equal(order.status,saved?'Entregue':'Pronto para entrega');assert.equal(save.disabled,saved)}
});
