import test from'node:test';
import assert from'node:assert/strict';
import{readFile}from'node:fs/promises';

const read=file=>readFile(new URL(`../${file}`,import.meta.url),'utf8');

test('mecânico salva diagnóstico e observação diretamente na O.S.',async()=>{
  const[review,access,supabase,index,databasePermission]=await Promise.all([
    read('src/order-review-requests.js'),read('src/access-control.js'),read('src/supabase.js'),read('index.html'),read('supabase/liberar-salvamento-os-todos-usuarios.sql')
  ]);
  assert.match(review,/\['#diagnosis','diagnosis'\],\['#services','observation'\]/);
  assert.match(review,/input\.readOnly=true/);
  assert.match(review,/saveOrderReviewRequest/);
  assert.match(review,/applyOrderReviewRequest/);
  assert.doesNotMatch(access,/addOnlyProtectedFields=\['#diagnosis','#services'/);
  assert.match(supabase,/entidade:'solicitacao_revisao_os'/);
  assert.match(supabase,/Somente o proprietário pode aplicar textos revisados/);
  assert.match(review,/canSaveOrders as canManageServices/);
  assert.match(access,/canSaveOrders/);
  assert.match(supabase,/body=\{reclamacao:[\s\S]*diagnostico:[\s\S]*observacoes:/);
  assert.match(supabase,/export async function saveSupabase\(localDb\)[\s\S]*await writeDatabase\(session\.access_token,localDb\)/);
  assert.match(databasePermission,/usuario_tem_permissao\('editOrders'\)/);
  assert.match(index,/order-review-requests\.js\?v=20261202-2/);
});

test('entrega usa somente o fechamento atual com confirmação do caixa',async()=>{
 const workflow=await read('src/order-workflow.js'),main=await read('src/main.js');
 assert.match(workflow,/await recordOrderDelivery\(order,terms.cashPayment,terms.credit,terms.card\);await updateOrderStatus\(order\.id,'Entregue'\)/);
 assert.doesNotMatch(main,/deliveryCashPopup|processReadyStock/);
});

test('salvamento pendente sobrevive a reinício sem bloquear a leitura atual',async()=>{
  const main=await read('src/main.js');
  assert.match(main,/cortez-garage-pending-db-v1/);
  assert.match(main,/pending&&!blocked\?pending:localStorage\.getItem\(DBKEY\)/);
  assert.match(main,/if\(pending&&!blocked\)\{try\{await pushMovement\(\)/);
  assert.match(main,/localStorage\.setItem\(RECOVERY_DB_KEY,pending\)/);
  assert.match(main,/await pullLatestDatabase\(true\)/);
  assert.match(main,/setInterval\(refreshVisibleDashboard,30000\)/);
});

test('APK não contém credencial fixa de sincronização',async()=>{
  const activity=await read('android/app/src/main/java/com/cortezgarage/app/MainActivity.java');
  const manifest=await read('android/app/src/main/AndroidManifest.xml');
  assert.doesNotMatch(activity,/SYNC_TOKEN|SYNC_URL|setItem\('cortez-sync/);
  assert.match(activity,/localStorage\.removeItem\(syncKey\)/);
  assert.doesNotMatch(manifest,/OrderNotificationService/);
});

test('estoque oferece baixa transacional e paginação de leituras',async()=>{
  const[supabase,migration]=await Promise.all([read('src/supabase.js'),read('supabase/estoque-baixa-atomica.sql')]);
  assert.match(supabase,/rpc\/processar_baixa_estoque/);
  assert.match(supabase,/async function readPages/);
  assert.match(migration,/for update/);
  assert.match(migration,/usuario_tem_permissao\('readyOrders'\)/);
});
