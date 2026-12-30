// Atualiza os compromissos previstos e a distribuição quinzenal dos custos fixos.
const CACHE='cortez-garage-v361-warranty-engine-tags';
const ROOT=new URL('./',self.location).pathname;
const SHELL=[
  './src/warranties.js?v=20261203-10',
  './src/warranty-period.js?v=20261203-10',
  './src/warranty-notice.js?v=20261203-10',
  './src/order-money.js?v=20261203-10',
  './src/registrations.js?v=20261203-10',
  './src/registration-search.js?v=20261202-2',
  './src/area-loader.js?v=20261203-10',
  './src/lazy-area-core.js?v=20261202-1',
  './src/table-read-cache.js?v=20261202-1',
  './src/order-save-status.js?v=20261203-10',
  './src/order-save-conflict.js?v=20261203-10',
  './src/order-outbox.js?v=20261201-2',
  './src/sector-unification.js?v=20261126-2',
  './src/sector-context.js?v=20261201-2',
  './src/sector-switcher.js?v=20261203-10',
  './src/sector.css?v=20261105-5',
  './',
  './index.html',
  './src/style.css?v=20261203-10&w=26',
  './src/checklist.css?v=20260829-3',
  './src/monthly-closing.css?v=20261001-1',
  './src/boot.js?v=20261203-10',
  './src/receipt-methods.js?v=20261117-1',
  './src/main.js?v=20261203-10',
  './src/electrical-order-view.js?v=20261118-1',
  './src/sector-order-data.js?v=20261105-2',
  './src/business-sectors.js',
  './src/access-control.js?v=20261203-10',
  './src/sector-suggestions.js?v=20261126-2',
  './src/order-budget-consistency.js?v=20261202-1',
  './src/budget-order.js?v=20261203-10',
  './src/pdf-order.js?v=20261105-2',
  './src/owner-diagnosis-observation.js?v=20261203-10',
  './src/order-workflow.js?v=20261203-10',
  './src/order-stock-links.js?v=20261008-1',
  './src/order-status.js?v=20261203-10',
  './src/delete-order.js?v=20261203-10',
  './src/entry-receipt.js?v=20261203-10',
  './src/closed-order-receipt.js?v=20261203-10',
  './src/dialog-accessibility.js?v=20260924-1',
  './src/order-layout.js?v=20261202-1',
  './src/checklist-history.js?v=20261202-1',
  './src/shopping.js?v=20261203-10',
  './src/shopping-checklist-data.js?v=20261023-8',
  './src/stock.js?v=20261203-10',
  './src/admin.js?v=20261203-10',
  './src/luizinho-returns.js?v=20261203-10',
  './src/reports.js?v=20261203-10',
  './src/service-quote-requests.js?v=20261203-10',
  './src/order-review-requests.js?v=20261203-10',
  './src/technical-report.js?v=20261203-10',
  './src/mechanic-commissions.js?v=20261203-10',
  './src/help.js?v=20261202-2',
  './src/ui-events.js?v=20260930-1',
  './src/stock-save-plan.js?v=20261008-1',
  './src/supabase.js?v=20261203-10',
  './src/card-fees.js?v=20261006-1',
  './src/monthly-closing.js?v=20261006-1&w=5',
  './src/financial-recovery.js?v=20261020-2',
  './src/mechanic-saturday.js?v=20261003-2',
  './src/mechanic-privacy.js?v=20261117-1',
  './manifest.webmanifest',
  './official-logo.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
const CORE=SHELL.filter(path=>[
  './',
  './index.html',
  './src/style.css?v=20261203-10&w=26',
  './src/boot.js?v=20261203-10',
  './official-logo.png',
  './icons/icon-192.png'
].includes(path));

self.addEventListener('install',event=>event.waitUntil(
  caches.open(CACHE).then(cache=>cache.addAll(CORE.map(path=>new URL(path,self.location).href))).then(()=>self.skipWaiting())
));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(ROOT))return;
  event.respondWith(fetch(event.request).then(response=>{
    if(response.ok)caches.open(CACHE).then(cache=>cache.put(event.request,response.clone()));
    return response;
  }).catch(()=>caches.match(event.request,{ignoreSearch:true}).then(response=>response||(event.request.mode==='navigate'?caches.match(new URL('./index.html',self.location).href,{ignoreSearch:true}):undefined))));
});
