import {locale} from './locale.js'

let settlementCurrency='RUB'
export function configureCurrency(currency){
 settlementCurrency=currency==='UZS'?'UZS':'RUB'
}
export function money(value){
 const amount=Number(value)/100
 if(settlementCurrency==='RUB'){
  return new Intl.NumberFormat(locale(),{style:'currency',currency:'RUB',minimumFractionDigits:0}).format(amount)
 }
 const label=locale()==='ru-RU'?'сум':locale()==='uz-Latn-UZ'?'so‘m':'UZS'
 return new Intl.NumberFormat(locale(),{maximumFractionDigits:2}).format(amount)+' '+label
}
