import { back, nav } from '../lib/router';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { isActive } from '../lib/library';
import { Empty, ModeIcon, PageHeader, SetThumb } from '../components/ui';

const GAMES = [
  { key: 'match', name: 'Match', about: 'Find the pairs as fast as you can.', min: 2 },
  { key: 'blast', name: 'Blast', about: 'Pick the right answer before it falls.', min: 4 },
] as const;

export default function Games() {
  const t = useT();
  const sets = useStore((s) => s.sets);
  const list = sets.filter(isActive).sort((a, b) => b.lastOpened - a.lastOpened);

  return (
    <section className="pb-32">
      <PageHeader title={t('Games')} onBack={() => back()} />
      <div className="space-y-4 px-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {GAMES.map((g) => (
            <div key={g.key} className="flex items-center gap-4 rounded-3xl bg-s1 p-4">
              <ModeIcon n={g.key} size={48} />
              <div className="min-w-0">
                <b className="block text-[19px]">{g.name}</b>
                <span className="text-[14px] text-mute">{t(g.about)}</span>
              </div>
            </div>
          ))}
        </div>
        <h2 className="pt-2 text-[20px] font-bold">{t('Choose a set')}</h2>
        {list.length === 0 ? (
          <Empty title={t('No sets yet')} action={<button className="btn-sm" onClick={() => nav('edit')}>{t('Create a set')}</button>} />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {list.map((s) => (
              <li key={s.id} className="min-w-0 rounded-3xl bg-s2 p-4">
                <div className="flex items-center gap-3">
                  <SetThumb cover={s.cover} />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[18px]">{s.title}</b>
                    <span className="text-[14px] text-mute">{t('{n} cards', { n: s.cards.length })}</span>
                  </div>
                </div>
                <div className="mt-3 flex gap-2.5">
                  {GAMES.map((g) => (
                    <button key={g.key} className="btn-sm flex-1 disabled:opacity-40" disabled={s.cards.length < g.min} onClick={() => nav(g.key, s.id)}>
                      {g.name}
                    </button>
                  ))}
                </div>
                {s.cards.length < 4 && <p className="mt-2 text-[13px] text-mute">{t('Blast needs at least 4 cards')}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
