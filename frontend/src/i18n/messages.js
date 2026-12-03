// Product labels only. User-entered messages, company names and document text retain their language.
export const locales={uz:'O‘zbekcha',ru:'Русский',en:'English'}
const rows=[
 ['Ish stoli','Рабочий стол','Dashboard'],['Yuklar bozori','Биржа грузов','Cargo marketplace'],['Transport va safarlar','Транспорт и рейсы','Vehicles and trips'],
 ['Buyurtmalar','Заказы','Bookings'],['Xarita','Карта','Map'],['Hisoblagichlar','Калькуляторы','Calculators'],['Yuk rejalash','План загрузки','Load planning'],
 ['Hisob daftari','Реестр операций','Ledger'],['Kompaniya','Компания','Company'],['AI yordamchi','ИИ-помощник','AI Copilot'],['Moliya','Финансы','Finance'],
 ['Taqdimot','Презентация','Presentation'],['Administrator','Администратор','Administrator'],['Operator','Оператор','Operator'],['Sozlamalar','Настройки','Settings'],
 ['Bildirishnomalar','Уведомления','Notifications'],['Platforma','Платформа','Platform'],['BOSHQARUV','УПРАВЛЕНИЕ','WORKSPACE'],['Platforma haqida','О платформе','About the platform'],['Chiqish','Выйти','Sign out'],
 ['Kirish','Вход','Sign in'],['Ro‘yxatdan o‘tish','Регистрация','Register'],['Hisob yarating','Создайте аккаунт','Create an account'],['Xush kelibsiz.','Добро пожаловать.','Welcome back.'],
 ['Ish turini tanlang va ma’lumotlaringizni kiriting.','Выберите роль и введите свои данные.','Choose your role and enter your details.'],['Yuklar va safarlaringizni bir joyda boshqaring.','Управляйте грузами и рейсами в одном месте.','Manage your cargo and trips in one place.'],
 ['Hisob turi','Тип аккаунта','Account type'],['Ism va familiya','Имя и фамилия','Full name'],['Telefon','Телефон','Phone'],['Parol','Пароль','Password'],['Elektron pochta','Электронная почта','Email'],
 ['Yuk egasi','Грузовладелец','Cargo owner'],['Haydovchi','Водитель','Driver'],['Parolni takrorlang','Повторите пароль','Confirm password'],['Parol mustahkamligi','Надёжность пароля','Password strength'],
 ['Foydalanish shartlari','Условия использования','Terms of use'],['Seansni eslab qolish','Запомнить меня','Remember me'],['Hisob yaratish','Создать аккаунт','Create account'],['Hisobga kirish','Войти','Sign in to account'],
 ['Asosiy shahar','Основной город','Home city'],['Kompaniya nomi','Название компании','Company name'],['Ish stolini ochish','Открыть рабочий стол','Open dashboard'],
 ['Profilni to‘ldiring','Заполните профиль','Complete your profile'],['Shahringiz va aloqa ma’lumotlaringizni kiriting.','Укажите город и контактные данные.','Enter your city and contact details.'],
 ['Profil','Профиль','Profile'],['Interfeys tili','Язык интерфейса','Interface language'],['Hisob xavfsizligi','Безопасность аккаунта','Account security'],['Yordam markazi','Поддержка','Support'],
 ['Barchasi','Все','View all'],['Saqlash','Сохранить','Save'],['Kuting…','Подождите…','Please wait…'],['Tanlang','Выберите','Choose'],['Yuklanmoqda…','Загрузка…','Loading…'],
 ['Ochiq','Открыто','Open'],['Qoralama','Черновик','Draft'],['Band','Занято','Reserved'],['Yo‘lda','В пути','In transit'],['Yakunlandi','Завершено','Completed'],['Yopildi','Закрыто','Closed'],
 ['Qabul qilindi','Принято','Accepted'],['Rad etildi','Отклонено','Rejected'],['Yetkazildi','Доставлено','Delivered'],['Bekor qilindi','Отменено','Cancelled'],['Bron qilindi','Забронировано','Booked'],
 ['Yuk nomi','Название груза','Cargo name'],['Toifa','Категория','Category'],['Transport turi','Тип транспорта','Vehicle type'],['Qayerdan','Откуда','Origin'],['Qayerga','Куда','Destination'],
 ['Og‘irligi (kg)','Вес (кг)','Weight (kg)'],['Hajmi (m³)','Объём (м³)','Volume (m³)'],['Olib ketish sanasi','Дата получения','Pickup date'],['Yetkazish muddati','Срок доставки','Delivery deadline'],
 ['Narx (so‘m)','Цена (сум)','Price (UZS)'],['E’lon holati','Состояние объявления','Listing status'],['Tashish shartlari','Условия перевозки','Transport conditions'],['E’lon qilish','Опубликовать','Publish'],
 ['Oxirgi tashuvlar','Последние перевозки','Recent shipments'],['So‘nggi xabarlar','Последние уведомления','Recent notifications'],['Faol tashuvlar','Активные перевозки','Active shipments'],
 ['Yakunlangan tashuvlar','Завершённые перевозки','Completed shipments'],['Mening ochiq yuklarim','Мои открытые грузы','My open cargo'],['Mos yuklar','Подходящие грузы','Matching cargo'],
 ['Hisoblangan daromad','Начисленный доход','Accrued earnings'],['Tashuv xarajati','Расходы на перевозку','Freight cost'],['Yuk joylashtirish','Разместить груз','List cargo'],['Safarlarni boshqarish','Управление рейсами','Manage trips'],
 ['Parolni o‘zgartirish','Изменить пароль','Change password'],['Joriy parol','Текущий пароль','Current password'],['Yangi parol','Новый пароль','New password'],
 ['Tashuvlar','Перевозки','Shipments'],['Narx takliflari','Ценовые предложения','Offers'],['Buyurtma chati','Чат заказа','Booking chat'],['Yuborish','Отправить','Send'],
 ['Xabar','Сообщение','Message'],['Tashuv jarayoni','Этапы перевозки','Shipment timeline'],['Joylashuv','Местоположение','Location'],['Baholash','Оценка','Review'],
 ['Operatsiyalar','Операции','Transactions'],['Bildirishnoma sozlamalari','Настройки уведомлений','Notification preferences'],['Murojaat yuborish','Отправить обращение','Submit ticket'],
 ['Tasdiqlash yoki tiklash kodi','Код подтверждения или восстановления','Verification or recovery code'],['Parol ko‘rinishi','Показать пароль','Show password'],
 ['Kamida 12 belgi','Не менее 12 символов','At least 12 characters'],['Parolingizni kiriting','Введите пароль','Enter your password'],
 ['Har bir kilometr —','Каждый километр —','Every kilometre brings'],['yangi daromad.','новый доход.','new earnings.'],['Bo‘sh qaytmang. Aqlli logistika bilan oldinga harakatlaning.','Находите груз для обратного рейса.','Find a paying load for your return trip.'],
 ['TRUCKORA haqida ↗','О TRUCKORA ↗','About TRUCKORA ↗']
]
export const translations=Object.fromEntries(rows.map(([uz,ru,en])=>[uz,{uz,ru,en}]))
export const translate=(text,lang)=>translations[text]?.[lang]??text
export function currentLanguage(){
  try{return Object.hasOwn(locales,globalThis.localStorage?.getItem('truckora.lang'))?localStorage.getItem('truckora.lang'):'uz'}catch{return 'uz'}
}
export const numberLocale=()=>({ru:'ru-RU',en:'en-GB',uz:'uz-UZ'})[currentLanguage()]
