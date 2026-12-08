import { back } from '../lib/router';
import { useStore } from '../lib/store';
import { PageHeader } from '../components/ui';

/** Matn dasturning haqiqiy ishlashiga mos bo'lishi shart: yangi ma'lumot yig'ilsa, shu yer ham yangilanadi */
const TEXT = {
  uz: {
    title: 'Maxfiylik',
    updated: 'Yangilangan: 2026-yil 8-dekabr',
    parts: [
      ['Hisob va mehmon rejimi', 'Hisob bilan kirsangiz, ma’lumot serverda ham saqlanadi. Mehmon sifatida 1 daqiqa sinab ko‘rishingiz mumkin; to‘plamlaringiz faqat shu qurilmada qoladi: ilova o‘chirilsa yoki brauzer tozalansa, yo‘qoladi.'],
      ['Hisob ochsangiz nima saqlanadi', 'Email, ism, foydalanuvchi nomi, o‘zingiz kiritgan bio va profil rasmi, to‘plamlar, kartalar va ularning rasmlari, papkalar, o‘rganish natijalari. Parol shifrlangan ko‘rinishda saqlanadi, uni hech kim ko‘ra olmaydi.'],
      ['Google orqali kirish', 'Google bizga ismingiz, emailingiz va profil rasmingiz manzilini beradi. Google parolingiz bizga kelmaydi.'],
      ['Hujjat skanerlash', 'Skanerlangan rasm qurilmangizda o‘qiladi va serverga yuborilmaydi. Til fayllari jsDelivr xizmatidan yuklanadi.'],
      ['Qayerda saqlanadi', 'Baza va fayllar Supabase xizmatida (Seul), sayt Vercel xizmatida. Bu xizmatlar texnik jurnallar (masalan, IP manzil) yuritishi mumkin.'],
      ['Kim ko‘radi', 'Shaxsiy to‘plamlar va natijalarni faqat siz ko‘rasiz; dastur egasi va administratorlar texnik xizmat uchun bazaga kira oladi. “Ommaviy” deb belgilagan to‘plamingiz, foydalanuvchi nomingiz va profil rasmingiz hammaga ko‘rinadi.'],
      ['Tashriflar', 'Hisobingiz bilan dasturni qachon ochganingiz (sana va vaqt) yoziladi. Hisobsiz kirilganda ham qurilmaga berilgan tasodifiy kod, qurilma turi, til, vaqt va mehmon rejimidan foydalanilgani yoziladi (ism va IP manzil saqlanmaydi, 180 kundan keyin o‘chiriladi). Mehmon bo‘lgan qurilmadan keyin hisobga kirsangiz, o‘sha tashriflar hisobingizga biriktiriladi; hisob o‘chirilsa, ular ham o‘chadi. Buni faqat dastur administratori ko‘radi.'],
      ['Taklif va shikoyat', 'Yuborgan xabaringiz ismingiz va emailingiz bilan saqlanadi. Uni faqat dastur administratori ko‘radi. Hisob o‘chirilsa, xabarlar ham o‘chadi.'],
      ['Guruhlar va sinflar', 'Guruh yoki sinfga qo‘shilsangiz, a’zolar foydalanuvchi nomingizni va siz qo‘shgan to‘plamlarni ko‘radi. Sinf o‘qituvchisi to‘liq ismingizni ham ko‘radi. Chiqib ketsangiz, to‘plamlaringiz u yerdan olib tashlanadi. Bildirishnomalar 90 kundan keyin o‘chiriladi.'],
      ['Push bildirishnomalar', 'Yoqsangiz, qurilmangizning xabar manzili va tanlagan tilingiz saqlanadi. Xabarlar brauzeringizning xabar xizmati (Google, Apple yoki Mozilla) orqali yuboriladi. O‘chirsangiz yoki hisobdan chiqsangiz, yuborilmaydi.'],
      ['Reklama va sotish', 'Reklama va kuzatuv vositalari yo‘q. Ma’lumotingiz sotilmaydi.'],
      ['O‘chirish', 'To‘plam so‘zlarini uning menyusidagi “So‘zlarni nusxalash” orqali olishingiz mumkin. Sozlamalarda hisobni o‘chirishni so‘rashingiz mumkin: 30 kun ichida bekor qilsa bo‘ladi, keyin ma’lumot o‘chiriladi. Xavfsizlik yozuvlari va zaxira nusxalar cheklangan muddat saqlanishi mumkin.'],
      ['Savollar', 'Savol yoki shikoyat bo‘lsa, havolani sizga bergan dastur egasiga murojaat qiling.'],
    ],
  },
  ru: {
    title: 'Конфиденциальность',
    updated: 'Обновлено: 8 декабря 2026 г.',
    parts: [
      ['Аккаунт и гостевой режим', 'С аккаунтом данные хранятся и на сервере. Гостем можно пробовать приложение 1 минуту; наборы остаются только на этом устройстве и пропадут при удалении приложения или очистке браузера.'],
      ['Что хранит аккаунт', 'Email, имя, имя пользователя, сведения о себе, наборы, карточки и картинки к ним, папки и результаты. Пароли хранятся в зашифрованном виде.'],
      ['Вход через Google', 'Google передаёт нам ваше имя, email и адрес фото профиля. Пароль Google мы не получаем.'],
      ['Сканирование документов', 'Снимок читается на вашем устройстве и никуда не отправляется. Языковые файлы загружаются с jsDelivr.'],
      ['Где хранится', 'База и файлы — в Supabase (Сеул), сайт — в Vercel. Эти службы могут вести технические журналы, например IP-адреса.'],
      ['Кто видит', 'Закрытые наборы и результаты видите только вы; владелец приложения и администраторы имеют доступ к базе для обслуживания. «Общие» наборы, имя пользователя и фото профиля видны всем.'],
      ['Посещения', 'Дата и время открытия приложения с вашим аккаунтом записываются. Посещения без аккаунта тоже записываются: случайный код устройства, тип устройства, язык, время и использование гостевого режима (без имени и IP-адреса; удаляются через 180 дней). Если позже войти в аккаунт с того же устройства, эти посещения привязываются к аккаунту и удаляются вместе с ним. Их видит только администратор.'],
      ['Предложения и жалобы', 'Ваше сообщение сохраняется вместе с именем и email. Его видит только администратор. При удалении аккаунта сообщения тоже удаляются.'],
      ['Группы и классы', 'Если вы вступаете в группу или класс, участники видят ваше имя пользователя и добавленные вами наборы. Учитель класса видит и ваше полное имя. Когда вы выходите, ваши наборы оттуда убираются. Уведомления удаляются через 90 дней.'],
      ['Push-уведомления', 'Если вы их включите, сохраняется адрес уведомлений устройства и выбранный язык. Уведомления доставляет служба браузера (Google, Apple или Mozilla). После отключения или выхода из аккаунта они не отправляются.'],
      ['Реклама и продажа', 'Нет рекламы и средств слежения. Данные не продаются.'],
      ['Копирование и удаление', 'Слова набора можно скопировать через «Копировать слова» в его меню. В настройках можно запросить удаление аккаунта: в течение 30 дней это можно отменить.'],
      ['Вопросы', 'По вопросам и жалобам обращайтесь к владельцу приложения, давшему вам ссылку.'],
    ],
  },
  en: {
    title: 'Privacy',
    updated: 'Updated: 8 December 2026',
    parts: [
      ['Account and guest mode', 'With an account your data is also stored on the server. You can try the app as a guest for 1 minute; your sets stay only on this device and are lost if you remove the app or clear the browser.'],
      ['What an account stores', 'Email, name, username, the bio and photo you add, sets, cards and their pictures, folders and study results. Passwords are stored hashed; nobody can read them.'],
      ['Google sign-in', 'Google gives us your name, email and profile picture address. We never receive your Google password.'],
      ['Document scanning', 'The picture you scan is read on your device and is not uploaded. Language files are downloaded from jsDelivr.'],
      ['Where it is stored', 'The database and files are on Supabase (Seoul), the website is on Vercel. These services may keep technical logs such as IP addresses.'],
      ['Who can see it', 'Only you see your private sets and results; the app owner and administrators can access the database for maintenance. Sets you mark “Public”, your username and your profile photo are visible to everyone.'],
      ['Visits', 'The date and time you open the app with your account are recorded. Visits without an account are also recorded with a random device code, device type, language, time and whether guest mode was used (no name or IP address; deleted after 180 days). If you later sign in on the same device, those visits are linked to your account and are deleted with it. Only the app administrator can see them.'],
      ['Suggestions and complaints', 'Your message is stored with your name and email. Only the app administrator can see it. Deleting your account deletes your messages too.'],
      ['Groups and classes', 'If you join a group or class, members see your username and the sets you add. A class teacher also sees your full name. When you leave, your sets are removed from it. Notifications are deleted after 90 days.'],
      ['Push notifications', 'If you turn them on, your device’s notification address and chosen language are stored. Notifications are delivered by your browser’s push service (Google, Apple or Mozilla). They stop when you turn them off or sign out.'],
      ['Ads and selling', 'No ads or tracking tools. Your data is not sold.'],
      ['Copying and deletion', 'You can copy a set’s words with “Copy terms” in its menu. In Settings you can request account deletion: you can cancel within 30 days, after which the data is deleted. Security records and backups may be kept for a limited time.'],
      ['Questions', 'For questions or complaints, contact the app owner who shared the link with you.'],
    ],
  },
};

export default function Privacy() {
  const lang = useStore((s) => s.lang);
  const x = TEXT[lang] ?? TEXT.en;
  return (
    <section className="pb-32">
      <PageHeader title={x.title} onBack={() => back()} />
      <div className="space-y-3 px-5">
        {x.parts.map(([h, p]) => (
          <div key={h} className="rounded-3xl bg-s1 p-5">
            <h2 className="mb-1.5 text-[19px] font-bold">{h}</h2>
            <p className="text-[16px] leading-relaxed text-mute">{p}</p>
          </div>
        ))}
        <p className="py-2 text-center text-[13px] text-mute">{x.updated}</p>
      </div>
    </section>
  );
}
