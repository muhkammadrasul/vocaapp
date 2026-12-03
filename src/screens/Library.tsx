import { useEffect, useMemo, useRef, useState } from 'react';
import { addFolder, deleteFolder, saveExternal, useStore } from '../lib/store';
import { nav } from '../lib/router';
import { useT } from '../lib/i18n';
import { searchPublic } from '../lib/cloud';
import type { StudySet } from '../types';
import { CardsGlyph, confirmDialog, Empty, Icon, PageHeader, promptDialog, toast } from '../components/ui';

function SetRow({ s, mine }: { s: StudySet; mine: boolean }) {
  const t = useT();
  return (
    <button onClick={() => nav('set', s.id)} className="flex w-full items-center gap-4 px-5 py-3 text-left active:opacity-70">
      <span className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-2xl bg-s2">
        <CardsGlyph />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[19px] font-semibold">{s.title}</b>
        <span className="mt-1 flex items-center gap-1.5 text-[15px] text-mute">
          <Icon n={s.isPublic ? 'globe' : 'lock'} s={14} />
          {t('{n} cards', { n: s.cards.length })} · {mine ? t('by you') : t('by {name}', { name: s.ownerName })}
        </span>
      </span>
    </button>
  );
}

export default function Library() {
  const t = useT();
  const me = useStore((s) => s.profile);
  const sets = useStore((s) => s.sets);
  const folders = useStore((s) => s.folders);
  const [tab, setTab] = useState<'sets' | 'folders' | 'saved'>('sets');
  const [open, setOpen] = useState<string | null>(null);

  const mine = useMemo(() => sets.filter((s) => !s.external && s.ownerId === me.id).sort((a, b) => b.updatedAt - a.updatedAt), [sets, me.id]);
  const saved = useMemo(() => sets.filter((s) => s.external), [sets]);

  const tabs: ['sets' | 'folders' | 'saved', string][] = [
    ['sets', t('My sets')],
    ['folders', t('Folders')],
    ['saved', t('Saved')],
  ];

  return (
    <section className="pb-32">
      <PageHeader
        title={t('Your library')}
        right={
          <button className="ib" aria-label={t('Search')} onClick={() => nav('search')}>
            <Icon n="search" s={24} />
          </button>
        }
      />
      <div className="mx-5 mb-4 flex rounded-full bg-s1 p-1" role="tablist">
        {tabs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 rounded-full py-2.5 text-[16px] font-semibold ${tab === k ? 'bg-brand' : 'text-mute'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'sets' &&
        (mine.length ? (
          <div className="md:grid md:grid-cols-2">{mine.map((s) => <SetRow key={s.id} s={s} mine />)}</div>
        ) : (
          <Empty title={t('No sets yet')} sub={t('Create your first set to start studying.')} action={<button className="btn-sm" onClick={() => nav('edit')}>{t('Create a set')}</button>} />
        ))}

      {tab === 'folders' && (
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
              const inside = sets.filter((s) => s.folderId === f.id);
              const isOpen = open === f.id;
              return (
                <li key={f.id} className="overflow-hidden rounded-3xl bg-s1">
                  <div className="flex items-center">
                    <button className="flex flex-1 items-center gap-4 p-4 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : f.id)}>
                      <Icon n="folder" s={28} cls="text-brand2" />
                      <span className="flex-1">
                        <b className="block text-[19px]">{f.name}</b>
                        <span className="text-[14px] text-mute">{t('{n} sets', { n: inside.length })}</span>
                      </span>
                      <Icon n={isOpen ? 'up' : 'down'} />
                    </button>
                    <button
                      className="ib mr-2 text-bad"
                      aria-label={t('Delete folder')}
                      onClick={async () => {
                        if (await confirmDialog(t('Delete folder "{name}"? Sets inside are kept.', { name: f.name }), t('Delete'), true)) deleteFolder(f.id);
                      }}
                    >
                      <Icon n="trash" s={20} />
                    </button>
                  </div>
                  {isOpen && (
                    <div className="border-t border-line pb-2">
                      {inside.length ? inside.map((s) => <SetRow key={s.id} s={s} mine={s.ownerId === me.id} />) : <p className="p-4 text-[15px] text-mute">{t('Empty. Use "Move to folder" in a set menu.')}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {tab === 'saved' &&
        (saved.length ? (
          <div className="md:grid md:grid-cols-2">{saved.map((s) => <SetRow key={s.id} s={s} mine={false} />)}</div>
        ) : (
          <Empty icon={<Icon n="bookmark" s={44} />} title={t('Nothing saved yet')} sub={t('Find public sets made by others and save them here.')} action={<button className="btn-sm" onClick={() => nav('search')}>{t('Find public sets')}</button>} />
        ))}
    </section>
  );
}

export function Search() {
  const t = useT();
  const sets = useStore((s) => s.sets);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<StudySet[] | null>(null);
  const [err, setErr] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const my = ++seq.current;
    setRows(null);
    setErr(false);
    const tm = setTimeout(() => {
      searchPublic(q)
        .then((r) => my === seq.current && setRows(r))
        .catch(() => my === seq.current && (setErr(true), setRows([])));
    }, 250);
    return () => clearTimeout(tm);
  }, [q]);

  const open = (s: StudySet) => {
    saveExternal(s);
    toast(t('Saved to your library'));
    nav('set', s.id);
  };

  return (
    <section className="pb-32">
      <PageHeader title={t('Find public sets')} onBack={() => nav('library', undefined, undefined, true)} />
      <div className="px-5 pb-3">
        <input autoFocus className="inp" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search by title or author')} aria-label={t('Search')} />
      </div>
      {rows === null && <p className="py-10 text-center text-mute">{t('Searching…')}</p>}
      {err && <p className="px-5 text-center text-bad">{t('Search failed. Check your connection.')}</p>}
      {rows && rows.length === 0 && !err && <Empty title={t('No sets found')} sub={t('Try another word.')} />}
      {rows && rows.length > 0 && (
        <ul className="md:grid md:grid-cols-2">
          {rows.map((s) => {
            const have = sets.some((x) => x.id === s.id);
            return (
              <li key={s.id}>
                <button onClick={() => open(s)} className="flex w-full items-center gap-4 px-5 py-3 text-left active:opacity-70">
                  <span className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-2xl bg-s2">
                    <CardsGlyph />
                  </span>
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
