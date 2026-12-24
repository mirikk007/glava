# Локализация «Главы» / Glava platformasining til sozlamalari

## Русский

Интерфейс работает на русском и узбекском языках. Узбекский использует латиницу. Ранее доступный английский сохранён. Язык выбирается через меню с флагом. Настройка хранится отдельно для каждого локального порта.

| Раздел | Адрес | Что локализовано | Файлы |
|---|---|---|---|
| Витрина | http://127.0.0.1:4210/ | Главная, меню жанров, фильтры, поиск, карточка, автор, справка, избранное, корзина и оформление | `public/store.js`, `public/filters.js`, `public/merchandising.js`, `public/ui.js` |
| Читатель | http://127.0.0.1:4211/ | Регистрация, вход, полка, покупки, абонементы, печатные и почтовые заказы, подписки и оценки | `public/reader.js`, `public/community.js`, `public/postal.js`, `public/printing.js`, `public/passes.js` |
| Читалка | http://127.0.0.1:4210/#read/1/0 | Оглавление, закрытые главы, фрагмент, настройки, страницы и переход к покупке | `public/reader.js`, `public/page-view.js` |
| Автор | http://127.0.0.1:4212/ | Профиль, редактор, импорт, отправка на проверку, продажи, выплаты, привилегии, акции и почтовые заказы | `public/studio.js`, `public/docx.js`, `public/privileges.js`, `public/promotions.js`, `public/postal.js` |
| Сотрудник и суперадмин | http://127.0.0.1:4213/ и http://127.0.0.1:4214/ | Вход, приглашения, роли, права, модерация, поддержка, аналитика, сверка и настройки | `public/admin.js`, `public/desk.js`, `public/actions.js`, `public/analytics.js`, `public/demand.js`, `public/serials.js` |

### Устройство и границы

- `public/locale.js` выбирает язык, формат дат и чисел, обрабатывает стандартные серверные сообщения и безопасно подставляет перевод в HTML. `public/uz.js` хранит узбекские подписи, подсказки, статусы и сообщения. Русский берётся из исходных строк.
- При смене языка сохраняется адрес раздела. Редактор перед перезагрузкой сохраняет изменённый черновик. Cookie входа, правила доступа, цены и валюта операции от языка не зависят.
- Русские значения жанров в базе, идентификаторы статусов и права ролей сохраняют действующие значения. В интерфейсе показываются переведённые подписи. Это сохраняет совместимость с фильтрами, данными старых изданий и ссылками.
- Книги, названия, имена, отзывы, обращения и поля, введённые пользователями, отображаются на исходном языке. Для старых записей переводятся известные системные формулировки. Свободный текст в истории и нестандартные сообщения сохраняют исходную формулировку.
- Подсказки приложения о заполнении форм переведены. Внешний вид системного окна выбора файла и других элементов операционной системы зависит от устройства.
- Узбекский словарь доступен локально. Перевод при работе платформы не требует сервиса перевода. В проекте нет автоматического перевода рукописей или входящих сообщений.

### Проверка

В Chrome пройдены 35 состояний на каждом языке, включая витрину, фильтры, формы входа, читалку и оба служебных кабинета. Для узбекского проверен мобильный размер 390 px, для русского — настольный 1280 px. Проверены возврат на русский в админке и перевод ошибки входа. На 320 и 1440 px проверено переключение языка в каталоге с выбранным жанром и в открытой книге. Серверные тесты включают сохранение языка, перевод стандартного сообщения о почтовом заказе, безопасный вывод и сохранение исходного текста книги.

## O‘zbekcha

Til menyusidan **O‘zbekcha** yoki **Русский** bandini tanlang. Tanlov har bir mahalliy kabinet uchun alohida saqlanadi. Avvalgi inglizcha interfeys ham mavjud.

- **Vitrina, 4210.** Bosh sahifa, katalog, janrlar, qidiruv, filtrlar, kitob sahifasi, yordam va savat.
- **Kitobxon kabineti, 4211.** Ro‘yxatdan o‘tish, kirish, javon, xaridlar, abonementlar, buyurtmalar, obunalar va baholar.
- **Muallif kabineti, 4212.** Profil, kitob muharriri, nashrga yuborish, savdo, mablag‘ chiqarish hamda pochta buyurtmalari.
- **Xodim va bosh administrator kabinetlari, 4213 va 4214.** Kirish, taklifnomalar, rollar, huquqlar, kitoblarni tekshirish, yordam xizmati va hisobotlar.

Tilni o‘zgartirish kirish huquqlari va buyurtma narxini o‘zgartirmaydi. Tizimning standart xabarlari tarjima qilinadi. Kitob matnlari, ismlar, sharhlar, manzillar va foydalanuvchilar yozgan boshqa matnlar asl tilida ko‘rsatiladi.
