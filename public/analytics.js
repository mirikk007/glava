import {locale as formatLocale,t as tr,htmlText as trHtml} from './locale.js'
import {api,esc,money,table,option,S} from './ui.js'

const monthNow=()=>new Date().toISOString().slice(0,7)
const channelName=value=>esc(value==='unknown'?tr("Источник неизвестен"):value==='direct'?tr("Прямой заход"):value)
const ratio=(n,d)=>d?(100*n/d).toLocaleString(formatLocale(),{maximumFractionDigits:1})+'%':'—'
const average=(n,d)=>n===null||!d?'—':money(Math.round(n/d))
export async function analyticsPage(){
 const params=new URLSearchParams(location.hash.split('?')[1])
 const month=params.get('month')||monthNow(),days=Number(params.get('days')||30)
 const result=await api('analytics',{month,days})
 const rows=result.rows.map(r=>[channelName(r.channel),String(r.buyers),r.cost===null?tr("Не внесены"):money(r.cost),
  average(r.cost,r.buyers),average(r.gross,r.buyers),average(r.net,r.buyers),
  r.repeat+' · '+ratio(r.repeat,r.buyers),r.observed+` ${tr("из")} `+r.buyers])
 const costs=S.me.permissions.includes('analytics.cost')?`<details><summary>${trHtml("Внести расходы канала")}</summary>
 <form id="channelcost" class="stack panel narrow"><input type="hidden" name="month" value="${month}">
 <label>${trHtml("Источник из utm_source")}<input required maxlength="64" name="channel" list="channels" placeholder="telegram"></label>
 <datalist id="channels">${result.rows.map(r=>'<option value="'+esc(r.channel)+'"></option>').join('')}</datalist>
 <label>${trHtml("Итого за")} ${month}, сум<input required type="number" name="amount" min="0" max="1460000000000" step=".01"></label>
 <small>${trHtml("Сумма заменяет прежние расходы этого канала за месяц.")}</small><button class="primary">${trHtml("Сохранить расходы")}</button></form></details>`:''
 return `<form class="row filters" id="analyticsperiod"><label>${trHtml("Месяц первой покупки (UTC)")}<input type="month" name="month" required value="${month}"></label>
 <label>${trHtml("После первой покупки")}<select name="days">${[30,60,90].map(n=>option(n,days,n+` ${tr("дней")}`)).join('')}</select></label>
 <button class="secondary">${trHtml("Показать")}</button></form>
 <h3>${trHtml("Каналы привлечения")}</h3>
 <p class="muted">${trHtml("CAC — расходы за месяц на одного нового покупателя. Выручка учитывает скидки и проведённые возвраты. Доход площадки равен выручке за вычетом авторских начислений, до операционных расходов.")}</p>
 ${table([tr("Канал"),tr("Покупатели"),tr("Расходы"),'CAC',tr("Выручка на покупателя"),tr("Доход площадки на покупателя"),tr("Купили ещё книгу"),tr("Прошло полное окно")],rows)}
 ${costs}<h3>${trHtml("Переходы к следующему тому")}</h3>
 <p class="muted">${trHtml("Среди купивших том N — сколько затем купили том N+1 за выбранное окно. Учитываются пронумерованные тома одного автора с опубликованным продолжением.")}</p>
 ${table([tr("Канал"),tr("Серия"),tr("Тома"),tr("Купили первый из пары"),tr("Купили следующий"),tr("Переход")],result.pairs.map(p=>[channelName(p.channel),esc(p.series)+` ${tr("· автор №")}`+p.owner,p.volume+' → '+(p.volume+1),p.buyers,p.next,ratio(p.next,p.buyers)]))}
 <p class="muted">${trHtml("Для размеченной ссылки добавьте ?utm_source=telegram перед #. При регистрации сохраняется источник первого захода в этой вкладке. Покупки до внедрения аналитики входят в группу с неизвестным источником.")}</p>`
}
