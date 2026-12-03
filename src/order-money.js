// Somente valores monetários da O.S.; quantidades, taxas e textos mantêm sua precisão.
export const roundOrderMoney=value=>{const number=Number(value);return Number.isFinite(number)?Math.round((number+Math.sign(number)*Number.EPSILON*Math.max(1,Math.abs(number)))*100)/100:value};
export function normalizeOrderMoney(row){const normalized={...row};for(const field of ['mao_obra','valor_pecas','desconto','total'])if(normalized[field]!==undefined&&normalized[field]!==null)normalized[field]=roundOrderMoney(normalized[field]);return normalized}
