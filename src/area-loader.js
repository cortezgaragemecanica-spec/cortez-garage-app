import{createAreaLoader}from'./lazy-area-core.js?v=20261202-1';
import{onUiUpdated}from'./ui-events.js?v=20260930-1';
import{getCurrentUser,hasPermission,isGustavoUser}from'./supabase.js?v=20261203-2';
const definitions={
 admin:{label:'Administrativo',icon:'◆',modules:['./admin.js?v=20261203-2','./luizinho-returns.js?v=20261203-2'],open:'openAdmin'},
 stock:{label:'Estoque',icon:'▦',modules:['./stock.js?v=20261203-2'],open:'openStock'},
 reports:{label:'Relatórios',icon:'▥',modules:['./reports.js?v=20261203-2'],open:'openReports'},
 registrations:{label:'Cadastros',modules:['./registrations.js?v=20261203-2'],open:'openRegistrations',insideOrders:true}
};
const load=createAreaLoader(definitions),owner=()=>getCurrentUser().email.toLowerCase()==='cortezgaragemecanica@gmail.com',allowed=name=>name!=='admin'||!isGustavoUser()&&(owner()||hasPermission('viewFinance'));
let navigation=0,deepLink=false;
async function open(name,button){if(!allowed(name))return;const ticket=++navigation;button.disabled=true;button.setAttribute('aria-busy','true');const old=button.innerHTML;button.textContent='Carregando…';try{const module=await load(name);if(ticket!==navigation||!allowed(name))return;await module[definitions[name].open]()}catch(error){alert('Não foi possível carregar esta área. Tente novamente. '+error.message)}finally{button.disabled=false;button.removeAttribute('aria-busy');button.innerHTML=old}}
addEventListener('popstate',()=>navigation++);
document.addEventListener('click',event=>{const button=event.target.closest?.('#openRegistrations');if(button)open('registrations',button)});
document.addEventListener('click',event=>{if(event.target.closest?.('[data-route],.shopping-route'))navigation++},true);
function install(){
 document.querySelectorAll('.admin-shortcut').forEach(button=>{button.hidden=!allowed('admin')});
 for(const [name,definition]of Object.entries(definitions)){
  if(definition.insideOrders)continue;
  if(!allowed(name)){document.querySelectorAll(`[data-lazy-area="${name}"]`).forEach(button=>button.remove());continue}
  for(const nav of document.querySelectorAll('aside nav,.mobile-nav')){if(nav.querySelector('.'+name+'-route'))continue;const button=document.createElement('button');button.type='button';button.className=name+'-route';button.dataset.lazyArea=name;const label=name==='admin'&&!owner()?'Financeiro':definition.label;button.innerHTML=`<i>${definition.icon}</i><span>${label}</span>`;button.onclick=()=>open(name,button);nav.append(button)}
 }
 if(!deepLink&&owner()&&new URLSearchParams(location.search).get('commissions')==='1'){deepLink=true;document.querySelector('.admin-route')?.click()}
}
onUiUpdated(install);addEventListener('cortez:user-access-updated',install);
