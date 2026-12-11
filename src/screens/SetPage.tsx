import { useEffect, useState } from 'react';
import { addFolder, addShortcut, deleteSet, duplicateSet, getState, moveToFolder, removeExternal, saveExternal, say, setStatus, resetProgress, toggleFavorite, toggleStar, touchOpened, useStore } from '../lib/store';
import { back, nav, toHome } from '../lib/router';
import { useT } from '../lib/i18n';
import { useSet, useStarred } from '../lib/hooks';
import { isArchived, isDraft, isVirtual, levelLabel } from '../lib/library';
import { canSpeak, cardStatus, setCounts } from '../lib/study';
import { ActionSheet, Avatar, confirmDialog, Empty, Icon, ModeIcon, PageHeader, promptDialog, Ring, toast, SheetItem } from '../components/ui';
import Leaderboard from '../components/Leaderboard';
import ShareSheet from '../components/ShareSheet';
import { copyLink, openRemoteSet } from '../lib/share';
import { getPreview } from '../lib/preview';
import { REPORT_TYPES, reportSet } from '../lib/admin';
import { authMessage, cloudEnabled } from '../lib/cloud';

export default function SetPage({ id }: { id: string }) {
  const t = useT();
  const set = useSet(id);
  const me = useStore((s) => s.profile);
  const progress = useStore((s) => s.progress);
  const starred = useStarred(id);
  const favorite = useStore((s) => s.favorites.includes(id));
  const shortcuts = useStore((s) => s.shortcuts);
  const tests = useStore((s) => s.tests);
  const folders = useStore((s) => s.folders);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [slide, setSlide] = useState(0);
  const [alpha, setAlpha] = useState(false);
  const [menu, setMenu] = useState<'none' | 'more' | 'folder' | 'shortcut' | 'report' | 'people'>('none');

  useEffect(() => {
    if (set) touchOpened(id);
  }, [id]);

  // qurilmada yo'q: havola yoki ulashish orqali ochilgan bo'lishi mumkin
  const [loading, setLoading] = useState(!set && cloudEnabled);
  useEffect(() => {
    if (set || !cloudEnabled) return setLoading(false);
    let live = true;
    setLoading(true);
    openRemoteSet(id).catch(() => false).then(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [id, me.id]);

  if (!set && loading) return <p className="py-20 text-center text-mute">…</p>;
  if (!set)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('Set not found')} action={<button className="btn-sm" onClick={() => toHome()}>{t('Home')}</button>} />
      </>
    );

  const virtual = isVirtual(id); // qiyin yoki yulduzchali so'zlar: boshqaruv amallari yo'q
  const preview = getPreview(id) !== undefined && !getState().sets.some((x) => x.id === id);
  const own = !virtual && set.ownerId === me.id && !set.external;
  const canCopy = own || set.allowCopy !== false;
  const n = set.cards.length;
  const counts = setCounts(set, progress);
  const history = tests.filter((x) => x.setId === id).slice(0, 5);
  const dots = Math.min(n, 5);

  const studyStatus = (st: 'new' | 'learning' | 'know') => {
    const ids = set.cards.filter((c) => cardStatus(progress[c.id]) === st).map((c) => c.id);
    if (!ids.length) return toast(t('Nothing here yet'));
    nav('flash', id, { ids });
  };

  const exportText = async () => {
    const text = set.cards.map((c) => `${c.term}\t${c.def}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast(t('Copied to clipboard'));
    } catch {
      toast(t('Copy failed'));
    }
  };

  const share = async () => {
    const r = await copyLink(id, set.title);
    if (r === 'copied') toast(t('Link copied'));
    else if (r === 'failed') toast(t('Copy failed'));
  };
  const canSharePeople = own && cloudEnabled && !me.guest;
  // egasi uchun bitta "Ulashish" oynasi (havola, hamma to'plamlar, odam); boshqalar uchun to'g'ridan-to'g'ri havola
  const shareItems: SheetItem[] = canSharePeople
    ? [{ label: t('Share'), icon: 'arrow' as const, onClick: () => setMenu('people') }]
    : set.isPublic && cloudEnabled && (preview || !me.guest)
    ? [{ label: t('Share link'), icon: 'arrow' as const, onClick: () => void share() }]
    : [];
  const copyItem = () => {
    const nid = duplicateSet(id);
    if (nid) {
      toast(t('Copied to your sets'));
      nav('set', nid);
    }
  };
  const resetItem: SheetItem = {
    label: t('Reset progress'),
    icon: 'restart',
    onClick: async () => {
      if (await confirmDialog(t('Reset your progress for this set?'), t('Reset'), true)) {
        resetProgress(set.cards);
        toast(t('Progress reset'));
      }
    },
  };

  const more: SheetItem[] = own
    ? [
        { label: t('Edit set'), icon: 'edit', onClick: () => nav('edit', id) },
        { label: t('Make a copy'), icon: 'copy', onClick: () => { const nid = duplicateSet(id); if (nid) { toast(t('Duplicated')); nav('set', nid); } } },
        { label: t('Save to folder'), icon: 'folder', onClick: () => setMenu('folder') },
        ...(folders.some((f) => f.id !== set.folderId && !shortcuts[f.id]?.includes(id)) ? [{ label: t('Add shortcut to folder'), icon: 'bookmark' as const, onClick: () => setMenu('shortcut') }] : []),
        isArchived(set)
          ? { label: t('Unarchive'), icon: 'restart' as const, onClick: () => { setStatus(id, undefined); toast(t('Restored')); } }
          : { label: t('Archive'), icon: 'down' as const, onClick: () => { setStatus(id, 'archived'); toast(t('Archived')); } },
        ...shareItems,
        { label: t('Copy terms'), icon: 'copy', onClick: exportText },
        resetItem,
        {
          label: t('Delete set'),
          icon: 'trash',
          danger: true,
          onClick: async () => {
            if (await confirmDialog(t('Delete "{title}"? You can restore it within 30 days.', { title: set.title }), t('Delete'), true)) {
              deleteSet(id);
              toast(t('Moved to Recently deleted'));
              toHome();
            }
          },
        },
      ]
    : preview
    ? [
        ...(canCopy ? [{ label: t('Make my own copy'), icon: 'copy' as const, onClick: copyItem }] : []),
        ...shareItems,
        ...(!me.guest && set.isPublic ? [{ label: t('Report'), icon: 'x' as const, onClick: () => setMenu('report') }] : []),
        resetItem,
      ]
    : [
        ...shareItems,
        ...(canCopy
          ? [
              { label: t('Make my own copy'), icon: 'copy' as const, onClick: () => { const nid = duplicateSet(id); if (nid) { toast(t('Copied to your sets')); nav('set', nid); } } },
              { label: t('Copy terms'), icon: 'copy' as const, onClick: exportText },
            ]
          : []),
        resetItem,
        ...(set.external && cloudEnabled && !me.guest ? [{ label: t('Report'), icon: 'x' as const, onClick: () => setMenu('report') }] : []),
        { label: t('Remove from library'), icon: 'trash', danger: true, onClick: () => { removeExternal(id); nav('library', undefined, undefined, true); } },
      ];

  const folderItems: SheetItem[] = [
    { label: t('No folder'), icon: 'x', onClick: () => moveToFolder(id, null) },
    ...folders.map((f): SheetItem => ({ label: f.name, icon: 'folder', onClick: () => { moveToFolder(id, f.id); toast(t('Moved')); } })),
    {
      label: t('New folder…'),
      icon: 'plus',
      onClick: async () => {
        const name = await promptDialog(t('Folder name'), t('e.g. English'));
        if (name) {
          addFolder(name);
          const f = getState().folders.find((x) => x.name === name);
          if (f) moveToFolder(id, f.id);
        }
      },
    },
  ];

  const shortcutItems: SheetItem[] = folders
    .filter((f) => f.id !== set.folderId && !shortcuts[f.id]?.includes(id))
    .map((f): SheetItem => ({ label: f.name, icon: 'folder', onClick: () => { addShortcut(f.id, id); toast(t('Shortcut added')); } }));

  const row = (label: string, c: number, color: string, st: 'new' | 'learning' | 'know') => (
    <button key={st} onClick={() => studyStatus(st)} className="mb-2.5 flex w-full items-center gap-4 rounded-3xl bg-s2 px-5 py-4 text-left text-[21px] font-semibold active:opacity-80">
      <Ring p={n ? (c / n) * 100 : 0} size={60} sw={6} color={color}>
        <span className="text-[20px] font-bold">{c}</span>
      </Ring>
      <span className="flex-1">{label}</span>
      <Icon n="arrow" cls="text-fg2" />
    </button>
  );

  return (
    <section className="pb-12">
      <PageHeader
        onBack={() => back()}
        right={
          virtual ? undefined : (
            <div className="flex">
              {set.external && !preview && (
                <button className="ib" aria-label={t('Saved')} onClick={() => toast(t('Saved in your library'))}>
                  <Icon n="bookmarkF" s={26} />
                </button>
              )}
              {preview ? (
                set.isPublic && (
                  <button className="btn-sm self-center" onClick={() => { saveExternal(set); toast(t('Saved to your library')); }}>
                    {t('Save')}
                  </button>
                )
              ) : (
              <button className={`ib ${favorite ? 'text-gold' : ''}`} aria-label={t('Favorite')} aria-pressed={favorite} onClick={() => toggleFavorite(id)}>
                <Icon n={favorite ? 'starF' : 'star'} s={26} />
              </button>
              )}
              <button className="ib" aria-label={t('More')} onClick={() => setMenu('more')}>
                <Icon n="more" s={26} />
              </button>
            </div>
          )
        }
      />

      {n > 0 && (
        <>
          <div className="relative px-3.5">
            <div
              className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto"
              onScroll={(e) => setSlide(Math.min(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth), dots - 1))}
            >
              {set.cards.map((c) => (
                <div key={c.id} className="flip3d relative h-[210px] w-full shrink-0 snap-center cursor-pointer" onClick={() => setFlipped((f) => ({ ...f, [c.id]: !f[c.id] }))}>
                  <div className={`flip-inner ${flipped[c.id] ? 'flipped' : ''}`}>
                    {[c.term, c.def].map((txt, k) => (
                      <div key={k} className={`flip-face ${k ? 'flip-back' : ''} grid place-items-center gap-2 rounded-[26px] bg-s2 p-6 text-center text-[26px] font-light`}>
                        <div>
                          {c.image && <img src={c.image} alt="" className="mx-auto mb-2 max-h-[90px] rounded-xl" />}
                          {txt}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button className="absolute bottom-4 right-9 z-[2] text-fg2" aria-label={t('Flashcards')} onClick={() => nav('flash', id)}>
              <Icon n="expand" s={26} />
            </button>
          </div>
          <div className="mb-5 mt-3 flex justify-center gap-2.5" aria-hidden="true">
            {Array.from({ length: dots }, (_, i) => (
              <i key={i} className={`h-2.5 w-2.5 rounded-full ${i === slide ? 'bg-brand2' : 'bg-s3'}`} />
            ))}
          </div>
        </>
      )}

      <div className="px-[18px] pb-[18px]">
        {set.cover && <img src={set.cover} alt="" className="mb-4 max-h-[190px] w-full rounded-[22px] object-cover" />}
        {isDraft(set) && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-s2 px-4 py-3">
            <span className="font-semibold text-gold">{t('This set is a draft')}</span>
            <button className="btn-sm" onClick={() => nav('edit', id)}>{t('Continue editing')}</button>
          </div>
        )}
        <h1 className="mb-3.5 text-[32px] font-bold leading-tight">{set.title}</h1>
        <div className="flex flex-wrap items-center gap-3 text-[18px] text-fg2">
          <Avatar name={set.ownerName.replace(/^@/, '')} color="#4255ff" size={36} photo={set.ownerId === me.id && !set.external ? me.photo : set.ownerPhoto} />
          <span>{own || virtual ? t('by you') : set.ownerName}</span>
          <span className="h-6 w-px bg-s3" />
          <span>{t('{n} terms', { n })}</span>
          {!virtual && (
            <span className="flex items-center gap-1 text-[15px] text-mute">
              <Icon n={set.isPublic ? 'globe' : 'lock'} s={16} />
              {set.isPublic ? t('Public') : t('Private')}
            </span>
          )}
        </div>
        {set.description && <p className="mt-3 text-[17px] text-mute">{set.description}</p>}
        {(set.level || set.category || set.tags?.length) && (
          <div className="mt-3 flex flex-wrap gap-2 text-[13px] font-semibold">
            {levelLabel(set.level) && <span className="rounded-full bg-s2 px-3 py-1">{t(levelLabel(set.level)!)}</span>}
            {set.category && <span className="rounded-full bg-s2 px-3 py-1">{set.category}</span>}
            {set.tags?.map((tag) => <span key={tag} className="rounded-full bg-s1 px-3 py-1 text-mute">#{tag}</span>)}
          </div>
        )}
        {!virtual && set.createdAt > 0 && (
          <p className="mt-3 text-[13px] text-mute">
            {t('Created {a} · Updated {b}', { a: new Date(set.createdAt).toLocaleDateString(), b: new Date(set.updatedAt).toLocaleDateString() })}
          </p>
        )}
      </div>

      {n === 0 ? (
        <Empty title={virtual ? t('Nothing here yet') : t('This set has no cards')} action={own ? <button className="btn-sm" onClick={() => nav('edit', id)}>{t('Add cards')}</button> : undefined} />
      ) : (
        <>
          <div className="flex flex-col gap-3 px-3.5">
            {!virtual && starred.length > 0 && (
              <button className="flex w-full items-center gap-5 rounded-[22px] bg-s1 px-6 py-5 text-left text-[22px] font-semibold active:opacity-80" onClick={() => nav('flash', id, { ids: starred })}>
                <Icon n="starF" s={32} cls="text-gold" />
                {t('Study starred ({n})', { n: starred.length })}
              </button>
            )}
            {(
              [
                ['flash', 'Flashcards', () => nav('flash', id)],
                ['learn', 'Learn', () => nav('learn', id)],
                ['test', 'Test', () => nav('test', id)],
                ['match', 'Match', () => nav('match', id)],
              ] as const
            ).map(([icon, label, go]) => (
              <button key={icon} onClick={go} className="flex w-full items-center gap-5 rounded-[22px] bg-s1 px-6 py-5 text-left text-[22px] font-semibold active:opacity-80">
                <ModeIcon n={icon} />
                {t(label)}
              </button>
            ))}
          </div>

          <div className="px-[18px] pt-8">
            <h3 className="mb-2.5 text-[24px] font-bold">{t('Your Progress')}</h3>
            <p className="mb-5 text-[17px] leading-relaxed text-fg2">{t('Your progress is based on how you answered each term in Flashcards, Learn and Test. Games are not counted.')}</p>
            {row(t('Not studied'), counts.new, '#7a88ff', 'new')}
            {row(t('Still learning'), counts.learning, '#ff8a3d', 'learning')}
            {row(t('Mastered'), counts.know, '#2ed39b', 'know')}
          </div>

          <div className="space-y-5 px-3.5 pt-6">
            {!virtual && <Leaderboard setId={id} />}
            {history.length > 0 && (
              <div className="panel">
                <h3 className="mb-3 text-[20px] font-bold">{t('Recent tests')}</h3>
                <ul className="space-y-2 text-[17px]">
                  {history.map((h) => (
                    <li key={h.id} className="flex justify-between">
                      <span className="text-mute">{new Date(h.at).toLocaleDateString()}</span>
                      <b>
                        {h.score} / {h.total} · {Math.round((h.score / Math.max(1, h.total)) * 100)}%
                      </b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="px-[18px] pt-8">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-[24px] font-bold">{t('Terms in this set')}</h3>
              <button className="shrink-0 text-[16px] font-semibold text-mute" onClick={() => setAlpha((a) => !a)}>
                {alpha ? t('Alphabetical') : t('Original')} ⇅
              </button>
            </div>
            <ul className="space-y-2.5">
              {(alpha ? [...set.cards].sort((a, b) => a.term.localeCompare(b.term)) : set.cards).map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-s1 p-4">
                  {c.image && <img src={c.image} alt="" className="h-14 w-14 rounded-xl object-cover" />}
                  <div className="min-w-0 flex-1">
                    <div className="text-[19px] font-semibold">{c.term}</div>
                    <div className="text-[17px] text-mute">{c.def}</div>
                    {c.example && <div className="mt-1 text-[14px] italic text-mute/80">{c.example}</div>}
                  </div>
                  {canSpeak(set.termLang) && (
                    <button className="ib" aria-label={t('Listen')} onClick={() => say(c.term, set.termLang)}>
                      <Icon n="spk" s={22} />
                    </button>
                  )}
                  <button className={`ib ${starred.includes(c.id) ? 'text-gold' : 'text-mute'}`} aria-label={t('Star')} aria-pressed={starred.includes(c.id)} onClick={() => toggleStar(id, c.id)}>
                    <Icon n={starred.includes(c.id) ? 'starF' : 'star'} s={22} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {menu === 'report' && (
        <ActionSheet
          onClose={() => setMenu('none')}
          items={REPORT_TYPES.map(([type, label]): SheetItem => ({
            label: t(label),
            onClick: () => {
              reportSet(id, type).then(
                () => toast(t('Report sent')),
                (e) => toast(t(authMessage(e)))
              );
            },
          }))}
        />
      )}
      {menu === 'people' && <ShareSheet setId={id} title={set.title} isPublic={set.isPublic} onClose={() => setMenu('none')} />}
      {menu === 'more' && <ActionSheet items={more} onClose={() => setMenu('none')} />}
      {menu === 'folder' && <ActionSheet items={folderItems} onClose={() => setMenu('none')} />}
      {menu === 'shortcut' && <ActionSheet items={shortcutItems} onClose={() => setMenu('none')} />}
    </section>
  );
}
