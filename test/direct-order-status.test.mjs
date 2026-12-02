import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=file=>readFile(new URL('../'+file,import.meta.url),'utf8');
test('fluxo direto mantém estoque e fechamento transacionais sem pedidos de aprovação',async()=>{
 const [workflow,manifest,worker,api,legacy,notifications]=await Promise.all(['src/order-workflow.js','index.html','public/sw.js','src/supabase.js','src/order-status-approval.js','src/owner-order-change-notifications.js'].map(read));
 assert.doesNotMatch(workflow,/submitOrderStatusRequest|Aguardando aprovação do proprietário|entrega aguarda aprovação/);
 assert.match(workflow,/await finalizeOrderReady\(order,links.selections\)/);
 assert.match(workflow,/await recordOrderDelivery\(order,terms.cashPayment,terms.credit,terms.card\)/);
 assert.match(workflow,/Selecione a condição \/ forma de pagamento/);
 for(const source of [manifest,worker])assert.doesNotMatch(source,/order-status-approval\.js|owner-order-change-notifications\.js/);
 assert.doesNotMatch(api,/export async function (submitOrderStatusRequest|readOrderStatusRequests|resolveOrderStatusRequest)/);
 assert.doesNotMatch(legacy,/addEventListener|setInterval|submitOrderStatusRequest/);
 assert.doesNotMatch(notifications,/addEventListener|setInterval|showNotification|header.prepend/);
});
test('migração preserva registros e demais proteções de acesso e estoque',async()=>{
 const sql=await read('supabase/retirar-aprovacao-status-os.sql');
 assert.match(sql,/conferir_status_solicitado_os\(\)[\s\S]*?return new;/);
 assert.match(sql,/auth.uid\(\) is not null and public.usuario_tem_permissao\('closeOrders'\)/);
 assert.doesNotMatch(sql,/\b(?:drop|truncate|delete|update|insert)\b/i);
 assert.doesNotMatch(sql,/disable.*(?:trigger|row level security)/i);
});
