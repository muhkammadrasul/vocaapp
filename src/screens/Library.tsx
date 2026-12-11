import { useEffect, useMemo, useRef, useState } from 'react';
import { addFolder, deleteFolder, purgeSet, removeShortcut, restoreSet, saveExternal, setStatus, togglePin, useStore } from '../lib/store';
import { back, nav, useRoute } from '../lib/router';
import { useT } from '../lib/i18n';
import { authMessage, cloudEnabled, searchPublic } from '../lib/cloud';
import { ownerUrl, sendLink, sharedWithMe } from '../lib/share';
import { isActive, autoGroups, isArchived, isDraft, matchesQuery, SortBy, sortSets, trashDaysLeft, virtualCards } from '../lib/library';
import type { StudySet } from '../types';
import { confirmDialog, Empty, Icon, IconName, PageHeader, promptDialog, SetThumb, toast } from '../components/ui';

/** "1 card" / "5 cards" */
const many = (t: ReturnType<typeof useT>, n: number, one: string, other: string) => (n === 1 ? t(one) : t(other, { n }));

function SetRow({ s, mine, shortcut }: { s: StudySet; mine: boolean; shortcut?: boolean }) {
  const t = useT();
  return (
    <button onClick={() => (isDraft(s) ? nav('edit', s.id) : nav('set', s.id))} className="flex w-full items-center gap-4 px-5 py-3 text-left active:opacity-70">
      <SetThumb cover={s.cover} />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[19px] font-semibold">{s.title || t('Untitled draft')}</b>
        <span className="mt-1 flex items-center gap-1.5 text-[15px] text-mute">
          {isDraft(s) ? <span className="rounded-full bg-s3 px-2 py-0.5 text-[12px] font-bold text-gold">{t('Draft')}</span> : <Icon n={s.isPublic ? 'globe' : 'lock'} s={14} />}
          {many(t, s.cards.length, '1 card', '{n} cards')} · {mine ? t('by you') : t('by {name}', { name: s.ownerName })}
          {shortcut && <span className="text-brand2">· {t('shortcut')}</span>}
        </span>
      </span>
    </button>
  );
}

/** Yig'ma to'plam qatori: qiyin yoki yulduzchali so'zlar */
function WordsRow({ id, title, icon, count }: { id: string; title: string; icon: IconName; count: number }) {
  const t = useT();
  return (
    <button onClick={() => nav('set', id)} className="flex w-full items-center gap-4 px-5 py-3 text-left active:opacity-70">
      <span className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-2xl bg-s2 text-gold">
        <Icon n={icon} s={30} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[19px] font-semibold">{title}</b>
        <span className="mt-1 block text-[15px] text-mute">{many(t, count, '1 card', '{n} cards')}</span>
      </span>
    </button>
  );
}

type Tab = 'shared' | 'sets' | 'recent' | 'favorites' | 'folders' | 'saved';
type View = Tab | 'archived' | 'trash';

export default function Library() {
  const t = useT();
  const me = useStore((s) => s.profile);
  const sets = useStore((s) => s.sets);
  const folders = useStore((s) => s.folders);
  const favorites = useStore((s) => s.favorites);
  const studies = useStore((s) => s.studies);
  const shortcuts = useStore((s) => s.shortcuts);
  const progress = useStore((s) => s.progress);
  const starred = useStore((s) => s.starred);
  const trash = useStore((s) => s.trash);
  const route = useRoute();
  const pinned = useStore((s) => s.pinned);
  const [view, setView] = useState<View>(route.name === 'library' ? (route.extra?.tab ?? 'sets') : 'sets');
  const [open, setOpen] = useState<string | null>(route.name === 'library' ? (route.extra?.open ?? null) : null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortBy>('opened');

  const isMine = (s: StudySet) => !s.external && s.ownerId === me.id;
  const shown = (list: StudySet[]) => list.filter((s) => matchesQuery(s, q));
  const sorted = (list: StudySet[]) => sortSets(shown(list), sort, studies);

  const visible = useMemo(() => sets.filter((s) => !isArchived(s)), [sets]);
  const mine = visible.filter(isMine);
  const saved = visible.filter((s) => s.external);
  const recent = sortSets(shown(visible.filter((s) => s.lastOpened > 0 && !isDraft(s))), 'opened', studies).slice(0, 20);
  const favs = visible.filter((s) => favorites.includes(s.id));
  const archived = sets.filter(isArchived);
  const difficult = useMemo(() => virtualCards('difficult', sets, progress, starred).length, [sets, progress, starred]);
  const starredCount = useMemo(() => virtualCards('starred', sets, progress, starred).length, [sets, progress, starred]);
  const groups = useMemo(() => autoGroups(sets), [sets]);

  const tabs: [Tab, string][] = [
    ['sets', t('My sets')],
    ['recent', t('Recent')],
    ['favorites', t('Favorites')],
    ['folders', t('Folders')],
    ['saved', t('Saved')],
    ...(cloudEnabled ? ([['shared', t('Shared with me')]] as [Tab, string][]) : []),
  ];
  const listView = view === 'sets' || view === 'recent' || view === 'favorites' || view === 'saved';

  const draftCount = useStore((s) => Object.keys(s.drafts).filter((k) => k.startsWith('new') || s.sets.some((x) => x.id === k)).length + s.sets.filter((x) => x.status === 'draft' && !s.drafts[x.id]).length);
  const list = (items: StudySet[]) => <div className="md:grid md:grid-cols-2 xl:grid-cols-3">{items.map((s) => <SetRow key={s.id} s={s} mine={isMine(s)} />)}</div>;
  const noMatch = <Empty title={t('No sets found')} sub={t('Try another word.')} />;

  const folderRow = (key: string, name: string, items: StudySet[], opts: { shortcutIds?: string[]; onDelete?: () => void; empty?: string }) => {
    const isOpen = open === key;
    return (
      <li key={key} className="overflow-hidden rounded-3xl bg-s1">
        <div className="flex items-center">
          <button className="flex flex-1 items-center gap-4 p-4 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : key)}>
            <Icon n="folder" s={28} cls="text-brand2" />
            <span className="flex-1">
              <b className="block text-[19px]">{name}</b>
              <span className="text-[14px] text-mute">{many(t, items.length, '1 set', '{n} sets')}</span>
            </span>
            <Icon n={isOpen ? 'up' : 'down'} />
          </button>
          {opts.onDelete && (
            <button className={`ib max-md:!hidden ${pinned?.includes(key) ? 'text-gold' : 'text-mute'}`} aria-label={pinned?.includes(key) ? t('Unpin folder') : t('Pin folder')} aria-pressed={!!pinned?.includes(key)} onClick={() => togglePin(key)}>
              <Icon n="pin" s={20} />
            </button>
          )}
          {opts.onDelete && (
            <button className="ib mr-2 text-bad" aria-label={t('Delete folder')} onClick={opts.onDelete}>
              <Icon n="trash" s={20} />
            </button>
          )}
        </div>
        {isOpen && (
          <div className="border-t border-line pb-2">
            {items.length === 0 && <p className="p-4 text-[15px] text-mute">{opts.empty}</p>}
            {items.map((s) => {
              const short = opts.shortcutIds?.includes(s.id);
              return (
                <div key={s.id} className="flex items-center">
                  <div className="min-w-0 flex-1">
                    <SetRow s={s} mine={isMine(s)} shortcut={short} />
                  </div>
                  {short && (
                    <button className="ib mr-2 text-mute" aria-label={t('Remove shortcut')} onClick={() => removeShortcut(key, s.id)}>
                      <Icon n="x" s={18} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="pb-32">
      <PageHeader
        title={t('Your library')}
        onBack={view === 'archived' || view === 'trash' ? () => setView('sets') : undefined}
        right={
          <button className="ib" aria-label={t('Search')} onClick={() => nav('search')}>
            <Icon n="search" s={24} />
          </button>
        }
      />

      {view !== 'archived' && view !== 'trash' && (
        <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto px-5" role="tablist">
          {tabs.map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={view === k}
              onClick={(e) => {
                setView(k);
                e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
              }}
              className={`shrink-0 rounded-full px-5 py-2.5 text-[16px] font-semibold ${view === k ? 'bg-brand' : 'bg-s1 text-mute'}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {listView && (
        <div className="mb-1 flex flex-col items-end gap-2 px-5">
          <input className="inp !py-2.5 !text-[16px]" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search your sets')} aria-label={t('Search your sets')} />
          {view !== 'recent' && (
            <select className="inp !w-auto !rounded-full !py-1.5 !text-[14px]" value={sort} onChange={(e) => setSort(e.target.value as SortBy)} aria-label={t('Sort')}>
              <option value="opened">{t('Recently opened')}</option>
              <option value="created">{t('Recently created')}</option>
              <option value="alpha">{t('A to Z')}</option>
              <option value="studied">{t('Most studied')}</option>
            </select>
          )}
        </div>
      )}

      {view === 'sets' && (
        <>
          {difficult > 0 && !q && <WordsRow id="difficult" title={t('Difficult words')} icon="flame" count={difficult} />}
          {cloudEnabled && !me.guest && !q && mine.some((x) => x.isPublic) && (
            <button
              className="mx-5 mb-2 flex w-[calc(100%-40px)] items-center gap-3 rounded-2xl bg-s1 px-4 py-3 text-left font-semibold"
              onClick={async () => {
                const r = await sendLink(ownerUrl(me.id), t('My sets'));
                if (r === 'copied') toast(t('Link copied'));
                else if (r === 'failed') toast(t('Copy failed'));
              }}>
              <Icon n="arrow" s={20} cls="text-brand2" />
              {t('Share all my public sets')}
            </button>
          )}
          {mine.length === 0 ? (
            <Empty title={t('No sets yet')} sub={t('Create your first set to start studying.')} action={<button className="btn-sm" onClick={() => nav('edit')}>{t('Create a set')}</button>} />
          ) : sorted(mine).length ? (
            list(sorted(mine))
          ) : (
            noMatch
          )}
          <div className="mt-4 flex flex-col gap-2.5 px-5">
            {archived.length > 0 && (
              <button className="btn-sec !py-3 !text-[16px]" onClick={() => setView('archived')}>
                {t('Archived ({n})', { n: archived.length })}
              </button>
            )}
            {trash.length > 0 && (
              <button className="btn-sec !py-3 !text-[16px]" onClick={() => setView('trash')}>
                {t('Recently deleted ({n})', { n: trash.length })}
              </button>
            )}
          </div>
        </>
      )}

      {view === 'recent' && (recent.length ? list(recent) : q ? noMatch : <Empty title={t('Nothing opened yet')} />)}

      {view === 'favorites' && (
        <>
          {starredCount > 0 && !q && <WordsRow id="starred" title={t('Starred words')} icon="starF" count={starredCount} />}
          {favs.length ? (
            sorted(favs).length ? list(sorted(favs)) : noMatch
          ) : (
            starredCount === 0 && <Empty icon={<Icon n="star" s={44} />} title={t('No favorites yet')} sub={t('Tap the star on a set or a word to keep it here.')} />
          )}
        </>
      )}

      {view === 'sets' && draftCount > 0 && (
        <button className="mx-5 mb-2 flex w-[calc(100%-40px)] items-center gap-3 rounded-2xl bg-s1 px-4 py-3 text-left font-semibold md:hidden" onClick={() => nav('drafts')}>
          <Icon n="edit" s={20} cls="text-gold" />
          {t('Drafts')} ({draftCount})
        </button>
      )}
      {view === 'shared' && <SharedWithMe />}
      {view === 'folders' && (
        <div className="px-5">
          <button
            className="btn-sec mb-4 !py-3"
            onClick={async () => {
              const name = await promptDialog(t('Folder name'), t('e.g. English'));
              if (name) addFolder(name);
            }}
          >
            + {t('New folder')}
          </button>
          {folders.length === 0 && <p className="py-8 text-center text-mute">{t('Folders help you group sets by subject.')}</p>}
          <ul className="space-y-3">
            {folders.map((f) => {
              const shortcutIds = (shortcuts[f.id] ?? []).filter((id) => visible.some((s) => s.id === id && s.folderId !== f.id));
              const inside = visible.filter((s) => s.folderId === f.id || shortcutIds.includes(s.id));
              return folderRow(f.id, f.name, inside, {
                shortcutIds,
                empty: t('Empty. Use "Move to folder" in a set menu.'),
                onDelete: async () => {
                  if (await confirmDialog(t('Delete folder "{name}"? Sets inside are kept.', { name: f.name }), t('Delete'), true)) deleteFolder(f.id);
                },
              });
            })}
          </ul>
          {groups.length > 0 && (
            <>
              <h2 className="pb-3 pt-6 text-[20px] font-bold">{t('Automatic')}</h2>
              <ul className="space-y-3">{groups.map((g) => folderRow(g.key, g.label, visible.filter((s) => g.ids.includes(s.id)), {}))}</ul>
            </>
          )}
        </div>
      )}

      {view === 'saved' &&
        (saved.length ? (
          sorted(saved).length ? list(sorted(saved)) : noMatch
        ) : (
          <Empty icon={<Icon n="bookmark" s={44} />} title={t('Nothing saved yet')} sub={t('Find public sets made by others and save them here.')} action={<button className="btn-sm" onClick={() => nav('search')}>{t('Search')}</button>} />
        ))}

      {view === 'archived' && (
        <div>
          <h2 className="h2">{t('Archived')}</h2>
          {archived.length === 0 && <p className="px-5 text-mute">{t('Nothing here yet')}</p>}
          {archived.map((s) => (
            <div key={s.id} className="flex items-center">
              <div className="min-w-0 flex-1">
                <SetRow s={s} mine={isMine(s)} />
              </div>
              <button
                className="btn-sm-sec mr-4"
                onClick={() => {
                  setStatus(s.id, undefined);
                  toast(t('Restored'));
                }}
              >
                {t('Unarchive')}
              </button>
            </div>
          ))}
        </div>
      )}

      {view === 'trash' && (
        <div>
          <h2 className="h2">{t('Recently deleted')}</h2>
          <p className="px-5 pb-2 text-[15px] text-mute">{t('Deleted sets are kept for 30 days.')}</p>
          {trash.length === 0 && <p className="px-5 text-mute">{t('Nothing here yet')}</p>}
          <ul className="space-y-3 px-5">
            {trash.map(({ set, deletedAt }) => (
              <li key={set.id} className="rounded-3xl bg-s1 p-4">
                <b className="block truncate text-[18px]">{set.title || t('Untitled draft')}</b>
                <span className="text-[14px] text-mute">
                  {t('{n} cards', { n: set.cards.length })} · {t('{n} days left', { n: trashDaysLeft(deletedAt) })}
                </span>
                <div className="mt-3 flex gap-2.5">
                  <button
                    className="btn-sm"
                    onClick={() => {
                      restoreSet(set.id);
                      toast(t('Restored'));
                    }}
                  >
                    {t('Restore')}
                  </button>
                  <button
                    className="btn-sm-sec !text-bad"
                    onClick={async () => {
                      if (await confirmDialog(t('Delete "{title}" forever? This cannot be undone.', { title: set.title }), t('Delete'), true)) purgeSet(set.id);
                    }}
                  >
                    {t('Delete forever')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Boshqalar menga ulashgan to'plamlar (internet kerak) */
function SharedWithMe() {
  const t = useT();
  const guest = useStore((x) => x.profile.guest);
  const [rows, setRows] = useState<{ id: string; title: string; owner: string }[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!guest) sharedWithMe().then(setRows, (e) => setError(t(authMessage(e))));
  }, [guest]);
  if (guest) return <Empty title={t('Sign in to see shared sets')} action={<button className="btn-sm" onClick={() => nav('auth')}>{t('Sign in')}</button>} />;
  if (error) return <p className="px-5 text-center text-bad">{error}</p>;
  if (!rows) return <p className="py-10 text-center text-mute">…</p>;
  if (!rows.length) return <Empty title={t('Nothing here yet')} />;
  return (
    <div className="md:grid md:grid-cols-2 xl:grid-cols-3">
      {rows.map((x) => (
        <button key={x.id} onClick={() => nav('set', x.id)} className="flex w-full items-center gap-4 px-5 py-3 text-left active:opacity-70">
          <SetThumb />
          <span className="min-w-0">
            <b className="block truncate text-[19px]">{x.title}</b>
            <span className="text-[15px] text-mute">@{x.owner}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function Search({ initial = '', by }: { initial?: string; by?: string }) {
  const t = useT();
  const sets = useStore((s) => s.sets);
  const meId = useStore((s) => s.profile.id);
  const [q, setQ] = useState(initial);
  // havola egasining o'zi ochsa: ommaviy to'plamlari qurilmadan olinadi
  const own = !!by && by === meId;
  // o'z to'plamlari ham (nom, so'z, tarjima) qidiriladi
  const mine = own ? sets.filter((x) => isActive(x) && !x.external && x.isPublic && matchesQuery(x, q)) : q.trim() && !by ? sets.filter((x) => isActive(x) && !x.external && matchesQuery(x, q)) : [];
  const [rows, setRows] = useState<StudySet[] | null>(null);
  const [err, setErr] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const my = ++seq.current;
    setRows(null);
    setErr(false);
    if (own) return setRows([]); // o'z to'plamlari yuqorida, qurilmadan
    const tm = setTimeout(() => {
      searchPublic(q, by)
        .then((r) => my === seq.current && setRows(r))
        .catch(() => my === seq.current && (setErr(true), setRows([])));
    }, 250);
    return () => clearTimeout(tm);
  }, [q, by, own]);
  const author = by ? (own ? t('you') : rows?.[0]?.ownerName) : undefined;

  const open = (s: StudySet) => {
    saveExternal(s);
    toast(t('Saved to your library'));
    nav('set', s.id);
  };

  return (
    <section className="pb-32">
      <PageHeader title={by ? (author ? t('Sets by {name}', { name: author }) : t('Public sets')) : t('Search')} onBack={() => back('library')} />
      <div className="px-5 pb-3">
        <input autoFocus={!by} className="inp" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search sets and words')} aria-label={t('Search')} />
      </div>
      {mine.length > 0 && (
        <>
          {!own && <h2 className="h2">{t('My sets')}</h2>}
          <div className="mb-4 md:grid md:grid-cols-2 xl:grid-cols-3">
            {mine.map((s) => (
              <SetRow key={s.id} s={s} mine />
            ))}
          </div>
          {!own && <h2 className="h2">{t('Public sets')}</h2>}
        </>
      )}
      {rows === null && <p className="py-10 text-center text-mute">{t('Searching…')}</p>}
      {err && <p className="px-5 text-center text-bad">{t('Search failed. Check your connection.')}</p>}
      {rows && rows.length === 0 && !err && !(own && mine.length) && <Empty title={t('No sets found')} sub={by ? t('This person has no public sets.') : t('Try another word.')} />}
      {rows && rows.length > 0 && (
        <ul className="md:grid md:grid-cols-2 xl:grid-cols-3">
          {rows.map((s) => {
            const have = sets.some((x) => x.id === s.id);
            return (
              <li key={s.id}>
                <button onClick={() => open(s)} className="flex w-full items-center gap-4 px-5 py-3 text-left active:opacity-70">
                  <SetThumb cover={s.cover} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[19px] font-semibold">{s.title}</b>
                    <span className="block truncate text-[15px] text-mute">
                      {t('{n} cards', { n: s.cards.length })} · {t('by {name}', { name: s.ownerName })}
                    </span>
                    {s.description && <span className="block truncate text-[14px] text-mute/80">{s.description}</span>}
                  </span>
                  <Icon n={have ? 'bookmarkF' : 'bookmark'} cls={have ? 'text-brand2' : 'text-mute'} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
