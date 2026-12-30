import{sectorStorage as storage}from'./sector-context.js?v=20261201-2';
import{warrantyRows}from'./warranty-period.js?v=20261203-11';
const KEY='cortez-warranty-notices-read-v1';
export function warrantyNoticeState(orders){let read=[];try{read=JSON.parse(storage.getItem(KEY)||'[]')}catch{}if(!Array.isArray(read))read=[];return warrantyRows(orders).filter(row=>row.expired&&!read.includes(row.key))}
export function acknowledgeWarrantyNotices(orders){let read=[];try{read=JSON.parse(storage.getItem(KEY)||'[]')}catch{}if(!Array.isArray(read))read=[];storage.setItem(KEY,JSON.stringify([...new Set([...read,...warrantyRows(orders).filter(row=>row.expired).map(row=>row.key)])]));document.dispatchEvent(new CustomEvent('cortez:warranty-notices-updated'))}
export function cachedWarrantyOrders(){try{return JSON.parse(storage.getItem('cortez-garage-v1')||'{}').orders||[]}catch{return[]}}
