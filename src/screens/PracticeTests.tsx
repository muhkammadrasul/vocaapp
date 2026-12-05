import { back, nav } from '../lib/router';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { isActive } from '../lib/library';
import { Empty, PageHeader, SetThumb } from '../components/ui';

/** Test topshirish uchun to'plam tanlash va oldingi natijalar */
export default function PracticeTests() {
  const t = useT();
  const sets = useStore((s) => s.sets);
  const tests = useStore((s) => s.tests);
  const list = sets.filter((s) => isActive(s) && s.cards.length > 0).sort((a, b) => b.lastOpened - a.lastOpened);
  const past = [...tests].sort((a, b) => b.at - a.at).slice(0, 30);

  return (
    <section className="pb-32">
      <PageHeader title={t('Practice tests')} onBack={() => back()} />
      <div className="space-y-3 px-5">
        <h2 className="text-[20px] font-bold">{t('Choose a set')}</h2>
        {list.length === 0 ? (
          <Empty title={t('No sets yet')} action={<button className="btn-sm" onClick={() => nav('edit')}>{t('Create a set')}</button>} />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {list.map((s) => (
              <li key={s.id} className="flex min-w-0 items-center gap-3 rounded-3xl bg-s2 p-4">
                <SetThumb cover={s.cover} />
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[18px]">{s.title}</b>
                  <span className="block text-[14px] text-mute">{s.lastTest != null ? t('You got {n}% on your last test', { n: s.lastTest }) : t("You haven't taken a test yet")}</span>
                </div>
                <button className="btn-sm shrink-0" onClick={() => nav('test', s.id)}>
                  {t('Start test')}
                </button>
              </li>
            ))}
          </ul>
        )}
        <h2 className="pt-4 text-[20px] font-bold">{t('Past results')}</h2>
        {past.length === 0 && <p className="text-mute">{t('Nothing here yet')}</p>}
        <ul className="space-y-2">
          {past.map((x) => (
            <li key={x.id} className="flex justify-between gap-3 rounded-2xl bg-s1 px-4 py-3">
              <span className="min-w-0 truncate">{sets.find((s) => s.id === x.setId)?.title ?? '—'}</span>
              <span className="shrink-0 text-mute">
                {x.score}/{x.total} · {new Date(x.at).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
