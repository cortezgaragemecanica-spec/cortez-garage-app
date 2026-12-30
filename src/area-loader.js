import{warrantyNoticeState,cachedWarrantyOrders}from'./warranty-notice.js?v=20261203-11';
import{createAreaLoader}from'./lazy-area-core.js?v=20261202-1';
import{onUiUpdated}from'./ui-events.js?v=20260930-1';
import{getCurrentUser,hasPermission,isGustavoUser}from'./supabase.js?v=20261203-11';
const definitions={
 warranties:{label:'Garantias',icon:'◇',modules:['./warranties.js?v=20261203-11'],open:'openWarranties'},
 admin:{label:'Administrativo',icon:'◆',modules:['./admin.js?v=20261203-11','./luizinho-returns.js?v=20261203-11'],open:'openAdmin'},
 stock:{label:'Estoque',icon:'▦',modules:['./stock.js?v=20261203-11'],open:'openStock'},
 reports:{label:'Relatórios',icon:'▥',modules:['./reports.js?v=20261203-11'],open:'openReports'},
 registrations:{label:'Cadastros',modules:['./registrations.js?v=20261203-11'],open:'openRegistrations',insideOrders:true}
};
const load=createAreaLoader(definitions),owner=()=>getCurrentUser().email.toLowerCase()==='cortezgaragemecanica@gmail.com',allowed=name=>name==='warranties'?hasPermission('viewDelivered'):name!=='admin'||!isGustavoUser()&&(owner()||hasPermission('viewFinance'));
let navigation=0,deepLink=false;
async function open(name,button){if(!allowed(name))return;const ticket=++navigation;button.disabled=true;button.setAttribute('aria-busy','true');const old=button.innerHTML;button.textContent='Carregando…';try{const module=await load(name);if(ticket!==navigation||!allowed(name))return;await module[definitions[name].open]()}catch(error){alert('Não foi possível carregar esta área. Tente novamente. '+error.message)}finally{button.disabled=false;button.removeAttribute('aria-busy');button.innerHTML=old}}
addEventListener('popstate',()=>navigation++);
document.addEventListener('click',event=>{const button=event.target.closest?.('#openRegistrations');if(button)open('registrations',button)});
document.addEventListener('click',event=>{if(event.target.closest?.('[data-route],.shopping-route'))navigation++},true);
function install(){
 const header=document.querySelector('.header-actions');let notice=document.querySelector('#warrantyEndedNotice');const count=owner()?warrantyNoticeState(cachedWarrantyOrders()).length:0;if(!count)notice?.remove();else if(header){if(!notice){notice=document.createElement('button');notice.id='warrantyEndedNotice';notice.className='secondary';notice.onclick=async()=>{await open('warranties',notice);const filter=document.querySelector('.warranties-page select');if(filter){filter.value='expired';filter.dispatchEvent(new Event('change'))}};header.append(notice)}const text='Garantias encerradas · '+count;if(notice.textContent!==text)notice.textContent=text}

 const home=document.querySelector('.home-menu');if(home&&allowed('warranties')&&!home.querySelector('.warranties-shortcut')){const button=document.createElement('button');button.className='warranties-shortcut';button.innerHTML='<i>◇</i><span><b>Garantias</b><small>Prazo de 90 dias e veículos atendidos</small></span><strong>→</strong>';button.onclick=()=>open('warranties',button);home.append(button)}
 document.querySelectorAll('.admin-shortcut').forEach(button=>{button.hidden=!allowed('admin')});
 for(const [name,definition]of Object.entries(definitions)){
  if(definition.insideOrders)continue;
  if(!allowed(name)){document.querySelectorAll(`[data-lazy-area="${name}"]`).forEach(button=>button.remove());continue}
  for(const nav of document.querySelectorAll('aside nav,.mobile-nav')){if(nav.querySelector('.'+name+'-route'))continue;const button=document.createElement('button');button.type='button';button.className=name+'-route';button.dataset.lazyArea=name;const label=name==='admin'&&!owner()?'Financeiro':definition.label;button.innerHTML=`<i>${definition.icon}</i><span>${label}</span>`;button.onclick=()=>open(name,button);nav.append(button)}
 }
 if(!deepLink&&owner()&&new URLSearchParams(location.search).get('commissions')==='1'){deepLink=true;document.querySelector('.admin-route')?.click()}
}
onUiUpdated(install);addEventListener('cortez:user-access-updated',install);

document.addEventListener('cortez:warranty-notices-updated',install);setInterval(install,60000);
