if(typeof window!=='undefined'){
// Ambiente fictício: nenhuma requisição deste teste é enviada ao Supabase real.
const fakeUser={id:'11111111-1111-4111-8111-111111111111',email:new URLSearchParams(location.search).get('profile')==='gustavo'?'gust.cribas@gmail.com':'cortezgaragemecanica@gmail.com',user_metadata:{name:'Teste isolado',device_id:'cleanup-test'}};
localStorage.setItem('cortez-garage-device-id-v1','cleanup-test');
localStorage.setItem('cortez-garage-supabase-session-v1',JSON.stringify({user:fakeUser,access_token:'isolated-test',refresh_token:'isolated-test',expires_at:4102444800}));
localStorage.setItem('cortez-garage-supabase-migration-v1','test');
const originalFetch=window.fetch.bind(window),fakeRows={clientes:[{id:'33333333-3333-4333-8333-333333333333',nome:'José Pesquisa',telefone:'(45) 99999-1000',cpf:'123.456.789-00',endereco:'Rua Teste'}],veiculos:[{id:'44444444-4444-4444-8444-444444444444',cliente_id:'33333333-3333-4333-8333-333333333333',placa:'ABC1D23',modelo:'Citroën C3',ano:'2019',cor:'Azul'}],ordens_servico:[],mecanicos:[{id:'22222222-2222-4222-8222-222222222222',nome:'Gustavo',ativo:true}],sincronizacao:[],estoque:[],lancamentos_financeiros:[],agendamentos:[]};
window.cleanupTestRequests=[];
window.fetch=async(input,options={})=>{
 const url=new URL(input,location.href);if(url.origin===location.origin)return originalFetch(input,options);
 window.cleanupTestRequests.push({path:url.pathname,method:options.method||'GET'});
 if(url.pathname.includes('/auth/'))return Response.json({user:fakeUser});
 if(url.pathname.includes('/rpc/'))return Response.json([]);
 const table=url.pathname.split('/').at(-1).replace(/^ae_/,''),rows=fakeRows[table]||[];
 if(options.method==='POST'){const body=JSON.parse(options.body||'{}');return Response.json(Array.isArray(body)?body: [{...body,id:body.id||crypto.randomUUID()}])}
 if(options.method==='PATCH'||options.method==='DELETE')return Response.json([]);
 const selected=url.searchParams.get('limit')==='1'?rows.slice(0,1):rows;
 return Response.json(selected,{headers:{'Content-Range':(rows.length?'0-'+(selected.length-1):'*')+'/'+rows.length}});
};

window.alert=message=>{console.error('TESTE ALERTA: '+message);const p=document.createElement('p');p.id='cleanupAlert';p.textContent=message;document.body.append(p)};

}
