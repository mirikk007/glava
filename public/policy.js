// Справочник функций общий для справки в панели и серверных проверок.
export const roles={
 guest:'Гость',reader:'Читатель',author:'Автор',seller:'Автор с допуском',
 editor:'Редактор витрины',moderator:'Модератор',rights:'Специалист по правам',
 support:'Поддержка',finance:'Финансовый оператор',controller:'Финансовый контролёр',
 admin:'Администратор доступа',auditor:'Аудитор'
}
export const scopes={
 guest:'Открытый каталог и фрагменты',reader:'Собственные заказы, полки и обращения',
 author:'Свои произведения и профиль',seller:'Свои издания и начисления',
 editor:'Опубликованные книги',moderator:'Назначенные версии и жалобы',
 rights:'Назначенные заявки, споры и апелляции',support:'Обращения и поиск по номеру заказа',
 finance:'Реестры и сверки',controller:'Подготовленные операции',admin:'Сотрудники и доступ пользователей',
 auditor:'Журнал и обезличенные сверки'
}
export const staffRoles=Object.keys(roles).slice(4)
export const critical=['admin','finance','controller','rights']
export const isStaff=role=>staffRoles.includes(role)
export const delegable=[
 'directory.read','orders.inspect','manuscript.read','manuscript.edit','display.edit','display.schedule',
 'genres.edit','banner.manage','analytics.read','analytics.cost','payment.read','reconcile.read',
 'review.claim','review.read','review.decide','review.hold','ticket.manage','ticket.reply','order.lookup',
 'print.manage','pass.manage','audit.read'
]
export const policy={
 guest:['catalog.read','rights.report'],reader:['rating.own','comment.own','author.follow','personal.use','order.buy','issue.report'],
 author:['book.write','income.read'],seller:['promo.own','book.sell','income.request'],
 editor:['banner.manage','display.edit','display.schedule','genres.edit'],
 moderator:['review.claim','review.read','review.decide','review.hold','complaint.handle'],
 rights:['serial.manage','license.handle','case.handle','appeal.handle'],
 support:['pass.manage','print.manage','ticket.reply','ticket.manage','order.lookup','refund.request','mail.retry'],
 finance:['analytics.read','analytics.cost','promo.prepare','payment.read','payment.prepare','reconcile.read'],
 controller:['promo.approve','payment.read','payment.approve','reconcile.read'],
 admin:['directory.read','orders.inspect','manuscript.read','manuscript.edit','account.manage','session.revoke','role.confirm','role.revoke','settings.manage','access.log'],
 auditor:['analytics.read','audit.read','reconcile.read']
}
export function permissions(role,superadmin=false){
 const own=policy[role]||[]
 if(role==='admin'&&superadmin)return [...policy.guest,...own,'role.invite','role.assign','banner.manage']
 if(isStaff(role))return [...policy.guest,...own]
 return Object.keys(roles).slice(0,Object.keys(roles).indexOf(role)+1).flatMap(k=>policy[k])
}
export const descriptions={
 'directory.read':'Карточки читателей и авторов','orders.inspect':'Реестр электронных и почтовых заказов',
 'manuscript.read':'Просмотр рукописей','manuscript.edit':'Правка черновиков',

 'banner.manage':'Оформление и запуск рекламных баннеров',
 'pass.manage':'Обработка заявок на абонемент',
 'print.manage':'Обработка печатных заказов',
 'analytics.read':'Аналитика привлечения и продаж','analytics.cost':'Учёт расходов на привлечение',
 'serial.manage':'Дела о сроках публикации',
 'promo.own':'Акции на свои книги','promo.prepare':'Подготовка акций площадки','promo.approve':'Согласование акций площадки',
 'rating.own':'Своя оценка и отзыв','comment.own':'Обсуждения и жалобы','author.follow':'Подписки и оповещения',
 'rights.report':'Сообщение о правах','reconcile.export':'Выгрузка сверки по отдельному разрешению',
 'catalog.read':'Витрина и фрагменты','personal.use':'Полка, профиль и поддержка','order.buy':'Свои покупки и возвраты','issue.report':'Жалоба и апелляция',
 'book.write':'Свои рукописи','income.read':'Свой отчёт','book.sell':'Платная публикация','income.request':'Запрос выплаты',
 'display.edit':'Порядок витрины','display.schedule':'Баннеры и полки','genres.edit':'Справочник жанров',
 'review.claim':'Взять заявку','review.read':'Открыть назначенный текст','review.decide':'Решение по версии','review.hold':'Скрыть на 24 часа','complaint.handle':'Жалобы на контент',
 'license.handle':'Допуск автора','case.handle':'Претензии по правам','appeal.handle':'Независимая апелляция',
 'ticket.reply':'Ответы','ticket.manage':'Распределение обращений','order.lookup':'Карточка заказа','refund.request':'Заявка на возврат','mail.retry':'Повтор уведомления',
 'payment.read':'Заказы и выплаты','payment.prepare':'Подготовка операций','payment.approve':'Подтверждение и отклонение','reconcile.read':'Обезличенная сверка',
 'account.manage':'Ограничить вход','session.revoke':'Завершить сессии','role.invite':'Пригласить сотрудника','role.assign':'Назначить роль','role.confirm':'Согласовать назначение','role.revoke':'Отозвать роль','settings.manage':'Настройки сервиса','access.log':'История доступа','audit.read':'Просмотр журнала'
}
