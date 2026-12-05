import { back, nav } from '../lib/router';
import { clearDraft, resumeDraft, useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { confirmDialog, Empty, Icon, PageHeader, SetThumb } from '../components/ui';

/** Tugallanmagan ishlar: avtomatik saqlangan nusxalar va "qoralama" holatidagi to'plamlar */
export default function Drafts() {
  const t = useT();
  const drafts = useStore((s) => s.drafts);
  const sets = useStore((s) => s.sets);
  const auto = Object.entries(drafts)
    // o'chirilgan to'plamning nusxasi ko'rsatilmaydi
    .filter(([key]) => key.startsWith('new') || sets.some((x) => x.id === key))
    .map(([key, set]) => ({ key, set, saved: false }));
  const saved = sets.filter((x) => x.status === 'draft' && !drafts[x.id]).map((set) => ({ key: set.id, set, saved: true }));
  const list = [...auto, ...saved];

  const open = (key: string, isSaved: boolean) => {
    if (isSaved || !key.startsWith('new')) return nav('edit', key);
    resumeDraft(key);
    nav('edit');
  };

  return (
    <section className="pb-32">
      <PageHeader title={t('Drafts')} onBack={() => back()} />
      {list.length === 0 && <Empty title={t('No drafts')} sub={t('Unfinished work appears here automatically.')} />}
      <ul>
        {list.map(({ key, set, saved: isSaved }) => {
          const n = set.cards.filter((c) => c.term.trim() || c.def.trim()).length;
          return (
            <li key={key} className="flex items-center">
              <button onClick={() => open(key, isSaved)} className="flex min-w-0 flex-1 items-center gap-4 px-5 py-3 text-left active:opacity-70">
                <SetThumb cover={set.cover} />
                <span className="min-w-0">
                  <b className="block truncate text-[19px]">{set.title.trim() || t('Untitled')}</b>
                  <span className="text-[15px] text-mute">{t('{n} cards', { n })}</span>
                </span>
              </button>
              {!isSaved && (
                <button
                  className="ib mr-3 text-bad"
                  aria-label={t('Delete draft')}
                  onClick={async () => {
                    if (await confirmDialog(t('Delete this draft?'), t('Delete'), true)) clearDraft(key);
                  }}
                >
                  <Icon n="trash" s={20} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
