import { useT } from '../lib/i18n';

/** Android ilovasini yuklab olish. iPhone'da va o'rnatilgan ilova ichida ko'rsatilmaydi. */
export default function ApkLink({ cls }: { cls: string }) {
  const t = useT();
  const hidden = /iPhone|iPad|iPod/.test(navigator.userAgent) || matchMedia('(display-mode: standalone)').matches;
  if (hidden) return null;
  return (
    <a href="/vocaapp.apk" download="VocaApp.apk" className={cls}>
      {t('Download the Android app')}
    </a>
  );
}
