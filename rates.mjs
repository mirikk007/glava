// Fallback remains dated because these values are display estimates only.
let rates={date:'22.12.2026',USD:83.2114,UZS:68.6638/10000}
export const referenceRates=()=>rates

export function parseRates(xml){
 const date=/<ValCurs[^>]* Date="(\d{2}\.\d{2}\.\d{4})"/i.exec(xml)?.[1]
 const rows=Array.from(xml.matchAll(/<Valute\b[^>]*>([\s\S]*?)<\/Valute>/g),m=>m[1])
 const result={date}
 for(const code of ['USD','UZS']){
  const row=rows.find(text=>text.includes('<CharCode>'+code+'</CharCode>'))
  const unit=Number(/<Nominal>(\d+)<\/Nominal>/.exec(row||'')?.[1])
  const rubles=Number(/<Value>([\d,]+)<\/Value>/.exec(row||'')?.[1].replace(',','.'))
  if(!(unit>0&&rubles>0&&Number.isFinite(rubles/unit)))throw Error('Currency rate missing')
  result[code]=rubles/unit
 }
 if(!date)throw Error('Rate date missing')
 return result
}

export async function updateRates(){
 try{
  const response=await fetch('https://www.cbr.ru/scripts/XML_daily.asp',{signal:AbortSignal.timeout(6000),redirect:'error'})
  if(!response.ok)return
  const next=parseRates(await response.text())
  const sortable=date=>date.split('.').reverse().join('')
  if(sortable(next.date)>=sortable(rates.date))rates=next
 }catch{
  // Keep the last dated snapshot when the provider is unreachable.
 }
}
