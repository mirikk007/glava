import {brandName,languageMenu,t as tr,htmlText as trHtml} from './locale.js'
import {S,btn,esc,icon,pageTitle,mainMenuLink} from './ui.js'
import {adminArea} from './desk.js'

const brand=`<div class="brand"><img src="/logo.svg" alt="">${brandName()}</div>`

export async function adminPage(tab){
 if(!S.me){
  const portal=document.documentElement.dataset.portal
  const title=portal==='super'?tr("Кабинет суперадмина"):tr("Вход для сотрудников")
  pageTitle(title)
  return `<main class="staff-entry"><section class="staff-card staff-login">
   ${brand}
   <div class="local-language">${languageMenu()}</div>
   <div class="staff-signin-icon">${icon('ShieldCheck',26)}</div><h1>${title}</h1>
   ${S.adminDemo&&(portal==='super'||S.adminDemoId)?`<p>${trHtml("Демонстрационная база. Изменения действуют до перезапуска.")}</p>
    ${btn('demo',portal==='staff'?tr("Демо-вход администратора"):tr("Войти как суперадмин"),'primary widebtn','ShieldCheck',portal==='staff'?Number(S.adminDemoId):3)}`:`
    <form id="login" data-mode="login" class="stack">
     <label>${trHtml("Служебная почта")}<input type="email" name="email" autocomplete="username" required></label>
     <label>${trHtml("Пароль")}<input type="password" name="password" minlength="12" maxlength="160" autocomplete="current-password" required></label>
     ${portal==='staff'?'':`<label>${trHtml("Код из приложения")}<input name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>`}
     <button class="primary">${trHtml("Войти")}</button>
     <div role="alert" class="error" id="staff-error"></div>
    </form>
    ${btn('desk',tr("Принять приглашение"),'text','','invite')}`}
  </section></main>`
 }
 const desk=await adminArea(tab)
 return `<header class="staff-bar"><div class="wrap staff-head">${brand}
  <div class="row">${languageMenu()}<span>${esc(S.me.name)}</span>${btn('logout',tr("Выйти"),'secondary','LogOut')}</div>
 </div></header><main class="wrap">${tab&&tab!=='overview'?mainMenuLink('admin/overview'):''}${desk}</main>`
}
