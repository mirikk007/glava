import {uzbek} from './uz.js'
import {en} from './en.js'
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
  `<button type="button" data-act="language" data-val="${code}" lang="${code}" ${code===language?'aria-current="true"':''}><svg aria-hidden="true" viewBox="0 0 30 20" width="22" height="15">${flags[code]}</svg>${name}</button>`).join('')
 return `<details id="language-picker"><summary title="${t('Язык интерфейса')}" aria-label="${t('Язык интерфейса')} · ${languages[language]}">
 <svg viewBox="0 0 30 20" width="26" height="18" aria-hidden="true">${flags[language]}</svg></summary>
 <div class="language-options">${choices}</div></details>`
}

const translations=Object.fromEntries(`Язык интерфейса|Interfeys tili|Interface language
Фильтры|Filtrlar|Filters
Сбросить всё|Tozalash|Reset all
Сбросить уточнения|Qo‘shimcha filtrlarni tozalash|Clear refinements
Убрать|Olib tashlash|Remove
Очистить поиск|Qidiruvni tozalash|Clear search
Жанры|Janrlar|Genres
Авторы|Mualliflar|Authors
Статус|Holat|Status
Метки|Belgilar|Tags
Новые|Yangi|Newest
Дешевле|Arzon|Cheapest
Рейтинг|Reyting|Rating
Порядок|Tartib|Sort
Все авторы|Barcha mualliflar|All authors
Любой статус|Barcha holatlar|Any status
Срок нарушен|Kechikmoqda|Overdue
Публикация остановлена|Nashr to‘xtatilgan|Publication stopped
Все предложения|Barcha takliflar|All offers
По умолчанию|Odatiy|Default order
Рекомендуем|Tavsiyalar|Recommended
Со скидкой|Chegirmali|On sale
Хиты|Bestsellerlar|Bestsellers
Сетка|Kataklar|Grid
Список|Ro‘yxat|List
Применённые фильтры|Faol filtrlar|Applied filters
Подборки|To‘plamlar|Collections
Поиск по жанрам|Janrni qidirish|Search genres
Поиск по авторам|Muallifni qidirish|Search authors
Всего книг в жанре|Janrdagi jami kitoblar|Total books in genre
Не применено|Qo‘llanmagan|Not applied
Показать|Ko‘rsatish|Show
Бесплатно можно прочитать до 10% текста.|Matnning 10% gacha qismini bepul o‘qing.|Read up to 10% of the text for free.
После покупки откроются все главы на полке.|Xariddan keyin barcha boblar javoningizda ochiladi.|After purchase, all chapters will be available on your shelf.
Электронные книги · Читайте в браузере|Elektron kitoblar · Brauzerda o‘qing|Ebooks · Read in your browser
Валюта|Valyuta|Currency
Справочный курс|Ma’lumot uchun kurs|Reference rate
Расчёты в рублях|Hisob-kitob rublda|Settled in roubles
Посмотреть|Ko‘rish|View
Каталог|Katalog|Catalogue
Избранное|Sevimlilar|Favorites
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
Заполните карточку на трёх языках|Kitob kartasini uch tilda to‘ldiring|Complete the book details in all three languages
Для публикации заполните название и аннотацию на всех трёх языках. Языки чтения зависят от текста глав.|Nashr qilish uchun nom va izohni uch tilda kiriting. O‘qish tillari boblar matniga bog‘liq.|Enter the title and description in all three languages to publish. Reading languages depend on the chapter texts.
Язык книги|Kitob tili|Book language
Перевод|Tarjima|Translation
Добавьте перевод каждой главы для публикации на другом языке.|Boshqa tilda nashr qilish uchun har bir bob tarjimasini kiriting.|To publish in another language, translate every chapter.
Недоступный язык книги|Kitob bu tilda mavjud emas|Book language unavailable
Проверьте заголовок и текст перевода|Tarjima sarlavhasi va matnini tekshiring|Check the translated title and text
Для скана доступен один язык|Skan uchun faqat bitta til mavjud|Scans support one language
Заполните перевод каждой главы|Har bir bob tarjimasini to‘ldiring|Complete the translation of every chapter
Следующий том|Keyingi jild|Next volume
Продолжить чтение|O‘qishni davom ettirish|Continue reading
Поиск по названию|Nomi bo‘yicha izlash|Search by title
Ничего не найдено|Hech narsa topilmadi|No results
Обзор|Umumiy ko‘rinish|Overview
Доступ и безопасность|Kirish va xavfsizlik|Access and security
Книги и витрина|Kitoblar va vitrina|Books and storefront
Заказы и финансы|Buyurtmalar va moliya|Orders and finance
Разделы кабинета|Kabinet bo‘limlari|Workspace sections
Раздел недоступен|Bo‘lim mavjud emas|Section unavailable
Выберите раздел из меню.|Menyudan bo‘limni tanlang.|Choose a section from the menu.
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
Имя или псевдоним|Ism yoki taxallus|Name or pen name
Хочу публиковать книги|Kitob nashr etmoqchiman|I want to publish books
Вход сотрудника|Xodimlar uchun kirish|Staff sign-in
Одноразовый код|Bir martalik kod|One-time code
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
Уменьшить шрифт|Shriftni kichraytirish|Decrease text size
Увеличить шрифт|Shriftni kattalashtirish|Increase text size
Шрифт с засечками|Serifli shrift|Serif typeface
Белая|Oq|White
Шалфей|Mavrak|Sage
Ночная|Tungi|Night
Закладка главы|Bobga xatcho‘p|Bookmark chapter
Демо|Demo|Demo
Реклама|Reklama|Sponsored
Режим чтения|O‘qish rejimi|Reading mode
Книга|Kitob|Book
Прокрутка|Sahifani surish|Scroll
Страница|Sahifa|Page
Глава|Bob|Chapter
Следующая страница|Keyingi sahifa|Next page
Предыдущая страница|Oldingi sahifa|Previous page
Конец бесплатного фрагмента|Bepul parcha tugadi|End of free preview
Купите книгу, чтобы продолжить чтение.|O‘qishni davom ettirish uchun kitobni sotib oling.|Buy the book to keep reading.
Следующая глава|Keyingi bob|Next chapter
Назад|Orqaga|Back
О книге|Kitob haqida|About the book
Выйти|Chiqish|Sign out
Личный кабинет|Shaxsiy kabinet|My account
Профиль|Profil|Profile
Подписки|Obunalar|Following
Уведомления|Bildirishnomalar|Notifications
Печатные заказы|Bosma buyurtmalar|Print orders
Этот сервер устарел. Откройте новый кабинет с отдельной демобазой.|Server eskirgan. Alohida sinov bazasidagi yangi kabinetni oching.|This server is out of date. Open the new workspace with separate demo data.
Открыть кабинет|Kabinetni ochish|Open workspace
Электронная книга оплачивается в рублях. Пересчёт в сумы справочный. Печатная книга и доставка указаны в сумах.|Elektron kitob uchun to‘lov rublda. So‘mdagi qiymat taxminiy. Bosma kitob va yetkazish narxi so‘mda.|Digital books are billed in rubles. Amounts in UZS are estimates. Print and delivery prices are in UZS.
Добавьте название, аннотацию или текст книги|Kitob nomi, tavsifi yoki matnini kiriting|Enter a title, summary or book text
Укажите название серии|Turkum nomini kiriting|Enter the series name
Введите название книги|Kitob nomini kiriting|Enter the book title
Добавьте аннотацию|Tavsif kiriting|Add a summary
Добавьте заголовок главы|Bob nomini kiriting|Enter a chapter title
Добавьте текст главы|Bob matnini kiriting|Enter the chapter text
Загрузите сканы страниц|Sahifa skanlarini yuklang|Upload page scans
Добавьте главу|Bob qo‘shing|Add a chapter
Удалить черновик|Qoralamani o‘chirish|Delete draft
Цена, сум|Narxi, so‘m|Price, UZS
Стоимость, сум|Qiymati, so‘m|Amount, UZS
Цена с доставкой, сум|Yetkazib berish bilan narxi, so‘m|Price with delivery, UZS
Цена за срок доступа, сум|Kirish muddati narxi, so‘m|Access period price, UZS
Доставка, сум|Yetkazib berish, so‘m|Delivery, UZS
Бюджет скидок, сум|Chegirmalar budjeti, so‘m|Discount budget, UZS
Цены электронных книг и расчёты указаны в сумах.|Elektron kitob narxlari va hisob-kitoblar so‘mda.|Digital book prices and payments are in Uzbek sums.
Допустимая цена от 0 до 14 600 000 сум|Narx 0 dan 14 600 000 so‘mgacha|Enter a price between 0 and 14,600,000 UZS
Укажите допустимый бюджет скидок|Ruxsat etilgan chegirma budjetini kiriting|Enter a valid discount budget
Укажите формат, условия и цену от 1 сум|Format, shartlar va 1 so‘mdan boshlab narxni kiriting|Enter a format, terms and a price of at least 1 UZS
Тип;Номер;Дата UTC;Ожидается в тийинах;Факт в тийинах|Tur;Raqam;UTC sana;Kutilgan tiyin;Haqiqiy tiyin|Type;Number;UTC date;Expected in tiyin;Actual in tiyin
Главное меню|Bosh menyu|Main menu
Доступ к книгам по абонементу|Abonement orqali kitoblardan foydalanish|Reading pass access
Срок доступа|Foydalanish muddati|Access period
Абонементы|Abonementlar|Reading passes
Мои оценки|Baholarim|My ratings
Отложенные|Saqlanganlar|Saved
Купленные|Sotib olinganlar|Purchased
История покупок|Xaridlar tarixi|Purchase history
Оформления|Rasmiylashtirishlar|Checkouts
Читаю|O‘qiyapman|Reading
Привилегии|Imtiyozlar|Privileges
Хит продаж|Eng ko‘p sotilgan|Bestseller
Продвижение|Reklama|Promoted
Демопример|Demo namuna|Demo example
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
const english={
 "Гость": "Guest",
 "Читатель": "Reader",
 "Автор": "Author",
 "Автор с допуском": "Approved author",
 "Редактор витрины": "Storefront editor",
 "Модератор": "Moderator",
 "Специалист по правам": "Rights specialist",
 "Поддержка": "Support",
 "Финансовый оператор": "Finance operator",
 "Финансовый контролёр": "Financial controller",
 "Администратор доступа": "Access administrator",
 "Аудитор": "Auditor",
 "Открытый каталог и фрагменты": "Public catalogue and samples",
 "Собственные заказы, полки и обращения": "Personal orders, shelves and support requests",
 "Свои произведения и профиль": "Own books and profile",
 "Свои издания и начисления": "Own editions and earnings",
 "Опубликованные книги": "Published books",
 "Назначенные версии и жалобы": "Assigned manuscripts and complaints",
 "Назначенные заявки, споры и апелляции": "Assigned applications, disputes and appeals",
 "Обращения и поиск по номеру заказа": "Support requests and order lookup",
 "Реестры и сверки": "Registers and reconciliation",
 "Подготовленные операции": "Prepared transactions",
 "Сотрудники и доступ пользователей": "Staff and user access",
 "Журнал и обезличенные сверки": "Audit log and anonymous reconciliation",
 "Карточки читателей и авторов": "Reader and author profiles",
 "Реестр электронных и почтовых заказов": "Digital and postal order register",
 "Просмотр рукописей": "View manuscripts",
 "Правка черновиков": "Edit drafts",
 "Оформление и запуск рекламных баннеров": "Prepare and launch book banners",
 "Обработка заявок на абонемент": "Manage reading pass applications",
 "Обработка печатных заказов": "Manage print orders",
 "Аналитика привлечения и продаж": "Acquisition and sales analytics",
 "Учёт расходов на привлечение": "Record acquisition costs",
 "Дела о сроках публикации": "Manage publishing deadlines",
 "Акции на свои книги": "Own promotions",
 "Подготовка акций площадки": "Prepare platform promotions",
 "Согласование акций площадки": "Approve platform promotions",
 "Своя оценка и отзыв": "Rate and review books",
 "Обсуждения и жалобы": "Discussions and reports",
 "Подписки и оповещения": "Follow authors and receive updates",
 "Сообщение о правах": "Report rights issues",
 "Выгрузка сверки по отдельному разрешению": "Export reconciliation data with approval",
 "Витрина и фрагменты": "Storefront and samples",
 "Полка, профиль и поддержка": "Shelf, profile and support",
 "Свои покупки и возвраты": "Personal purchases and refunds",
 "Жалоба и апелляция": "Reports and appeals",
 "Свои рукописи": "Own manuscripts",
 "Свой отчёт": "Own earnings report",
 "Платная публикация": "Publish paid books",
 "Запрос выплаты": "Request payouts",
 "Порядок витрины": "Storefront order",
 "Баннеры и полки": "Banners and shelves",
 "Справочник жанров": "Manage genres",
 "Взять заявку": "Claim a review",
 "Открыть назначенный текст": "Read assigned text",
 "Решение по версии": "Decide on a version",
 "Скрыть на 24 часа": "Hide for 24 hours",
 "Жалобы на контент": "Content complaints",
 "Допуск автора": "Approve authors for sales",
 "Претензии по правам": "Rights claims",
 "Независимая апелляция": "Independent appeals",
 "Ответы": "Reply to tickets",
 "Распределение обращений": "Assign tickets",
 "Карточка заказа": "Look up orders",
 "Заявка на возврат": "Request refunds",
 "Повтор уведомления": "Resend notifications",
 "Заказы и выплаты": "Orders and payouts",
 "Подготовка операций": "Prepare transactions",
 "Подтверждение и отклонение": "Approve or reject transactions",
 "Обезличенная сверка": "Anonymous reconciliation",
 "Ограничить вход": "Restrict sign-in",
 "Завершить сессии": "End sessions",
 "Пригласить сотрудника": "Invite staff",
 "Назначить роль": "Assign roles",
 "Согласовать назначение": "Approve assignments",
 "Отозвать роль": "Revoke roles",
 "Настройки сервиса": "Service settings",
 "История доступа": "Access history",
 "Просмотр журнала": "View event log",
 "Матрица прав": "Permissions matrix",
 "Обновить": "Refresh",
 "Пользователи": "Users",
 "Сотрудники": "Staff",
 "Настройки": "Settings",
 "Журнал доступа": "Access log",
 "Журнал событий": "Event log",
 "Роль": "Role",
 "Область": "Scope",
 "Разрешённые действия": "Allowed actions",
 "Ваша роль": "Your role",
 "Суперадмин": "Super administrator",
 "Кабинет суперадмина": "Super administrator workspace",
 "Для закрытых материалов дополнительно проверяются назначение, владелец и срок.": "Restricted materials also require a valid assignment, ownership check and access period.",
 "Читатели и авторы": "Readers and authors",
 "Реестр заказов": "Order register",
 "Управление платформой": "Platform management",
 "Демо ·": "Demo ·",
 "Данные обновлены": "Data refreshed",
 "Обновляем данные…": "Refreshing…",
 "Права сотрудника": "Staff permissions",
 "Сохранить права": "Save permissions",
 "Вход для сотрудников": "Staff sign-in",
 "Вход сотрудника": "Staff sign-in",
 "Демо-вход администратора": "Administrator demo sign-in",
 "Войти как суперадмин": "Sign in as super administrator",
 "Демонстрационная база. Изменения действуют до перезапуска.": "Demo data resets on restart.",
 "Реклама книг": "Book advertising",
 "Модерация книг": "Book moderation",
 "Жалобы": "Complaints",
 "Сроки публикаций": "Publishing deadlines",
 "Дела и заявки": "Cases and requests",
 "Допуски авторов": "Author approvals",
 "Витрина": "Storefront",
 "Обращения": "Tickets",
 "Поиск заказа": "Order lookup",
 "Акции": "Promotions",
 "Возвраты и выплаты": "Refunds and payouts",
 "Заказы": "Orders",
 "Фонд абонементов": "Reading pass fund",
 "Печатные заказы": "Print orders",
 "Спрос на форматы": "Format demand",
 "Аналитика продаж": "Sales analytics",
 "Сверка": "Reconciliation",
 "Ждут согласования": "Awaiting approval",
 "Активные сессии": "Active sessions",
 "Поиск по разделу": "Search this section",
 "Администратор": "Administrator"
}
export const t=source=>language==='uz'
 ? (Object.hasOwn(uzbek,source)?uzbek[source]:(translations[source]?.uz??source))
 : (translations[source]?.[language]??(language==='en'&&Object.hasOwn(english,source)?english[source]:language==='en'&&Object.hasOwn(en,source)?en[source]:source))

const entities={'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}
export const htmlText=source=>String(t(source)??'').replace(/[<>&"']/g,c=>entities[c])
export const currentLanguage=()=>language
export const brandName=()=>language==='ru'?'Глава':'Glava'

export function systemMessage(source){
 if(!source||language==='ru')return source
 const whole=t(source)
 if(whole!==source)return whole
 // Saved notifications use an order prefix and fixed text after the separator.
 const numbered=source.match(/^(Почтовый заказ №|Абонемент №|Оформление №|Заявка №)([0-9]+)(\s+·\s+|\.\s+|\s+)(.+)$/u)
 if(numbered) {
  const [,label,id,separator,body]=numbered
  const translatedBody=t(body)
  if(translatedBody!==body)return t(label)+id+separator+translatedBody
 }
 const print=source.match(/^(Заказ №)([0-9]+) · (.+) · ([^·]+)$/u)
 if(print&&t(print[4])!==print[4])return t(print[1])+print[2]+' · '+print[3]+' · '+t(print[4])
 const audit=source.match(/^(.+? №)([0-9]+)(.*)$/u)
 if(audit&&t(audit[1])!==audit[1])return t(audit[1])+audit[2]+audit[3]
 return source
}
