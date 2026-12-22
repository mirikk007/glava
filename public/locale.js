const languages={uz:'O‘zbekcha',ru:'Русский',en:'English'}
let language=localStorage.getItem('glava.language')
if(!Object.hasOwn(languages,language))language='ru'
document.documentElement.lang=language

export function setLanguage(value){
 if(!Object.hasOwn(languages,value)||value===language)return false
 language=value
 localStorage.setItem('glava.language',language)
 document.documentElement.lang=language
 return true
}
export const locale=()=>({ru:'ru-RU',uz:'uz-Latn-UZ',en:'en-GB'})[language]
const flags={
 ru:'<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#1751a0" d="M0 7h30v13H0z"/><path fill="#d52b1e" d="M0 13.5h30V20H0z"/>',
 uz:'<path fill="#1eb5e6" d="M0 0h30v20H0z"/><path fill="#1eb53a" d="M0 13h30v7H0z"/><path fill="#ce1126" d="M0 6h30v8H0z"/><path fill="#fff" d="M0 7h30v6H0zM6 1a2.4 2.4 0 1 0 0 4.8 2.8 2.8 0 0 1 0-4.8z"/><path fill="#fff" d="M10 1h.7v.7H10zm1.7 0h.7v.7h-.7zm1.7 0h.7v.7h-.7zM8.3 2.7H9v.7h-.7zm1.7 0h.7v.7H10zm1.7 0h.7v.7h-.7zm1.7 0h.7v.7h-.7zM6.6 4.4h.7v.7h-.7zm1.7 0H9v.7h-.7zm1.7 0h.7v.7H10zm1.7 0h.7v.7h-.7zm1.7 0h.7v.7h-.7z"/>',
 en:'<path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="4" d="m0 0 30 20m0-20L0 20"/><path stroke="#c8102e" stroke-width="1.6" d="m0 0 30 20m0-20L0 20"/><path stroke="#fff" stroke-width="7" d="M15 0v20M0 10h30"/><path stroke="#c8102e" stroke-width="4" d="M15 0v20M0 10h30"/>'
}
export function languageMenu(){
 const choices=Object.entries(languages).map(([code,name])=>
  `<button type="button" data-act="language" data-val="${code}" lang="${code}" ${code===language?'aria-current="true"':''}>${name}</button>`).join('')
 return `<details id="language-picker"><summary aria-label="${t('Язык интерфейса')} · ${languages[language]}">
 <svg viewBox="0 0 30 20" width="26" height="18" aria-hidden="true">${flags[language]}</svg></summary>
 <div class="language-options">${choices}</div></details>`
}

const translations=Object.fromEntries(`Язык интерфейса|Interfeys tili|Interface language
Каталог|Katalog|Catalogue
Поиск книг|Kitoblarni qidirish|Search books
Книга, автор или серия|Kitob, muallif yoki turkum|Book, author or series
Управление|Boshqaruv|Administration
Мои книги|Kitoblarim|My books
Авторам|Mualliflarga|For authors
Моя полка|Kitob javonim|My bookshelf
Корзина|Savat|Basket
Мой профиль|Profilim|My profile
Войти|Kirish|Sign in
Поддержка|Yordam|Support
Демо-кабинеты|Demo hisoblar|Demo accounts
Локальная версия · Тестовые платежи|Mahalliy versiya · Sinov to‘lovlari|Local version · Test payments
Выбор книг|Kitoblar tanlovi|Selected books
Выбор редакции|Muharrirlar tanlovi|Editors’ picks
Разделы каталога|Katalog bo‘limlari|Catalogue sections
Продолжить чтение|O‘qishni davom ettirish|Continue reading
Читать книгу|Kitobni o‘qish|Read the book
Читать фрагмент|Parchani o‘qish|Read the sample
Все книги|Barcha kitoblar|All books
Новинки|Yangi kitoblar|New releases
В процессе|Yozilmoqda|In progress
Бесплатно|Bepul|Free
Фэнтези|Fentezi|Fantasy
Любовные романы|Ishqiy romanlar|Romance
Детективы|Detektivlar|Mystery
Современная проза|Zamonaviy nasr|Contemporary fiction
Фантастика|Ilmiy fantastika|Science fiction
Мистика|Mistika|Supernatural fiction
Приключения|Sarguzashtlar|Adventure
Поэзия|She’riyat|Poetry
Нон-фикшн|Ilmiy-ommabop adabiyot|Non-fiction
Детские книги|Bolalar kitoblari|Children’s books
История|Tarix|History
Другое|Boshqa|Other
Книжная платформа|Kitob platformasi|Book platform
На витрине|Vitrinadagi kitoblar|Featured books
Ещё в каталоге|Katalogdagi boshqa kitoblar|More in the catalogue
По дате выхода|Nashr sanasi bo‘yicha|By publication date
Поиск|Qidiruv|Search
Каталог книг|Kitoblar katalogi|Book catalogue
Найдено|Topildi|Results
Жанр|Janr|Genre
Все жанры|Barcha janrlar|All genres
Цена|Narx|Price
Любая цена|Istalgan narx|Any price
Платные|Pullik|Paid
Формат|Format|Format
Все форматы|Barcha formatlar|All formats
Готовая книга|Tugallangan kitob|Completed book
Сортировка|Saralash|Sort
Порядок витрины|Vitrina tartibi|Featured order
Сначала новые|Avval yangilari|Newest first
Сначала дешевле|Avval arzonlari|Lowest price first
По рейтингу|Reyting bo‘yicha|By rating
Сбросить|Tozalash|Reset
Ничего не нашлось|Hech narsa topilmadi|No results found
Попробуйте другой запрос или уберите фильтры.|Boshqa so‘rovni sinab ko‘ring yoki filtrlarni olib tashlang.|Try another search or clear the filters.
Книга недоступна|Kitob mavjud emas|Book unavailable
Скан страниц · Сохранена оригинальная вёрстка|Skanerlangan sahifalar · Asl sahifa tuzilishi saqlangan|Scanned pages · Original layout preserved
Текстовое издание · Настраиваемый размер шрифта|Matnli nashr · Shrift o‘lchami sozlanadi|Text edition · Adjustable font size
До 10% бесплатно|10% gacha bepul|Up to 10% free
В корзине|Savatda|In basket
В корзину|Savatga qo‘shish|Add to basket
Поделиться|Havolani ulashish|Share
Содержание|Mundarija|Contents
Вам может понравиться|Sizga yoqishi mumkin|You might also like
В каталог|Katalogga|Browse catalogue
Книг пока нет|Hozircha kitoblar yo‘q|No books yet
Отложить книгу|Kitobni saqlash|Save book
Убрать из отложенных|Saqlanganlardan olib tashlash|Remove from saved
Куплено|Sotib olingan|Purchased
По абонементу|Abonement orqali|Included in pass
Купить отдельно|Alohida sotib olish|Buy separately
Купить за|Sotib olish:|Buy for
Удалить|Olib tashlash|Remove
Корзина пуста|Savat bo‘sh|Your basket is empty
Добавьте книгу из каталога.|Katalogdan kitob qo‘shing.|Add a book from the catalogue.
Включить в заказ|Buyurtmaga qo‘shish|Include in order
Покупка недоступна|Xarid qilib bo‘lmaydi|Purchase unavailable
Перейти к оформлению|Rasmiylashtirishga o‘tish|Proceed to checkout
Итог с действующими скидками появится на следующем шаге.|Amaldagi chegirmalar bilan jami summa keyingi bosqichda chiqadi.|The total including discounts will appear at checkout.
Мои оформления|Rasmiylashtirishlarim|My checkouts
Создать аккаунт|Hisob yaratish|Create an account
Войти в «Главу»|«Глава»ga kirish|Sign in to Glava
Электронная почта|Elektron pochta|Email
Пароль|Parol|Password
Уже есть аккаунт|Hisobim bor|I already have an account
Зарегистрироваться|Ro‘yxatdan o‘tish|Register
Принять приглашение|Taklifni qabul qilish|Accept invitation
Закрыть|Yopish|Close
Глава недоступна|Bob mavjud emas|Chapter unavailable
Глава доступна после покупки|Bobni xariddan keyin o‘qish mumkin|This chapter is available after purchase
Добавить в корзину|Savatga qo‘shish|Add to basket
К книге|Kitobga qaytish|Back to the book
Бесплатный фрагмент|Bepul parcha|Free sample
Ознакомительный фрагмент|Tanishtiruv parchasi|Book sample
Следующая глава|Keyingi bob|Next chapter
Назад|Orqaga|Back
О книге|Kitob haqida|About the book
Выйти|Chiqish|Sign out
Личный кабинет|Shaxsiy kabinet|My account
Профиль|Profil|Profile
Подписки|Obunalar|Following
Уведомления|Bildirishnomalar|Notifications
Печатные заказы|Bosma buyurtmalar|Print orders
Абонементы|Abonementlar|Reading passes
Мои оценки|Baholarim|My ratings
Отложенные|Saqlanganlar|Saved
Купленные|Sotib olinganlar|Purchased
История покупок|Xaridlar tarixi|Purchase history
Оформления|Rasmiylashtirishlar|Checkouts
Читаю|O‘qiyapman|Reading
Покупка книги|Kitob xaridi|Book purchase
Тестовая оплата. Деньги не спишутся.|Sinov to‘lovi. Pul yechilmaydi.|Test payment. You won’t be charged.
Промокод|Promokod|Promo code
Применить|Qo‘llash|Apply
К оплате|To‘lov summasi|Amount due
Подтвердить покупку|Xaridni tasdiqlash|Confirm purchase
Здесь пока нет записей|Hozircha yozuvlar yo‘q|No records yet`.split('\n').map(line=>{
 const [key,uzbek,english]=line.split('|')
 return [key,{uz:uzbek,en:english}]
}))
export const t=source=>translations[source]?.[language]??source
