import { useEffect, useMemo, useRef, useState } from 'react';
import { clearDraft, deleteSet, getState, newSetDraft, resetProgress, saveDraft, saveSet, useStore } from '../lib/store';
import { back, nav, toHome, toSet } from '../lib/router';
import { scanImage } from '../lib/scan';
import { useT } from '../lib/i18n';
import { fileToDataUrl, LANGS, parseBulk, uid } from '../lib/study';
import { cardsFromFile } from '../lib/importFile';
import { CATEGORIES, duplicateTerms, isDraft, isExpired, isSubstantialChange, LEVELS, parseTags } from '../lib/library';
import type { Card, StudySet } from '../types';
import { confirmDialog, Empty, Icon, PageHeader, SwitchRow, toast } from '../components/ui';

const blank = (): Card => ({ id: uid(), term: '', def: '' });

/** Mazmun o'zgarganini bilish uchun (id va vaqtlarsiz) */
const signature = (s: StudySet) =>
  JSON.stringify([
    s.title, s.description, s.isPublic, s.folderId, s.termLang, s.defLang ?? 'uz-UZ', s.level ?? '', s.category ?? '', s.tags ?? [], s.cover ?? '', s.allowCopy ?? true,
    s.cards.map((c) => [c.term, c.def, c.image ?? '', c.example ?? '']),
  ]);

export default function Editor({ id, extra }: { id?: string; extra?: { bulk?: boolean } }) {
  const t = useT();
  const me = useStore((s) => s.profile);
  const folders = useStore((s) => s.folders);
  const existing = useMemo(() => (id ? getState().sets.find((x) => x.id === id) : undefined), [id]);
  const key = id ?? 'new';

  const original = useMemo<StudySet>(() => {
    if (existing) return { ...existing, cards: existing.cards.map((c) => ({ ...c })) };
    return { ...newSetDraft(), cards: [blank(), blank(), blank()] };
  }, [existing]);
  // saqlanmay qolgan o'zgarishlar: faqat shu to'plamning hozirgi versiyasiga tegishli bo'lsa tiklanadi
  const stored = useMemo(() => {
    const d = getState().drafts[key];
    return d && (!existing || d.updatedAt === existing.updatedAt) ? d : undefined;
  }, [key, existing]);

  const [draft, setDraft] = useState<StudySet>(stored ?? original);
  const [restored, setRestored] = useState(!!stored);
  const [tagsText, setTagsText] = useState(() => (draft.tags ?? []).join(', '));
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [removedOpen, setRemovedOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(!!extra?.bulk);
  const [bulk, setBulk] = useState('');
  const fileFor = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const saved = useRef(false);
  const scanInput = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  /** qo'shimcha amallari ochilgan karta */
  const [more, setMore] = useState<string | null>(null);

  const dirty = signature(draft) !== signature(original);
  useEffect(() => {
    if (saved.current) return;
    if (dirty) saveDraft(key, draft);
    else clearDraft(key);
  }, [draft, dirty, key]);

  if (id && !existing)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('Set not found')} />
      </>
    );
  if (existing && (existing.ownerId !== me.id || existing.external))
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t("You can't edit someone else's set")} sub={t('Make your own copy from the set menu.')} />
      </>
    );

  const unpublished = !existing || isDraft(existing);
  const patch = (p: Partial<StudySet>) => setDraft((d) => ({ ...d, ...p }));
  const setCard = (cid: string, p: Partial<Card>) => setDraft((d) => ({ ...d, cards: d.cards.map((c) => (c.id === cid ? { ...c, ...p } : c)) }));
  const move = (i: number, dir: number) =>
    setDraft((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.cards.length) return d;
      const cards = [...d.cards];
      [cards[i], cards[j]] = [cards[j], cards[i]];
      return { ...d, cards };
    });
  const del = (cid: string) => setDraft((d) => ({ ...d, cards: d.cards.length > 1 ? d.cards.filter((c) => c.id !== cid) : d.cards }));

  const append = (list: { term: string; def: string; example?: string }[]) => {
    setDraft((d) => {
      const cards = d.cards.filter((c) => c.term.trim() || c.def.trim());
      return { ...d, cards: [...cards, ...list.map((p) => ({ id: uid(), ...p }))] };
    });
    toast(t('{n} cards added', { n: list.length }));
  };

  const parsed = parseBulk(bulk);
  const addBulk = () => {
    if (!parsed.length) return toast(t('Nothing to import. Use "term - definition" on each line.'));
    append(parsed);
    setBulk('');
    setBulkOpen(false);
  };

  const importFile = async (f?: File | null) => {
    if (!f) return;
    try {
      const list = await cardsFromFile(f);
      if (!list.length) return toast(t('No cards found in the file'));
      append(list);
      setBulkOpen(false);
    } catch {
      toast(t('Could not read the file'));
    } finally {
      if (importInput.current) importInput.current.value = '';
    }
  };

  const pickImage = async (f?: File | null) => {
    const cid = fileFor.current;
    if (!f || !cid) return;
    try {
      setCard(cid, { image: await fileToDataUrl(f) });
    } catch {
      toast(t('Could not load image'));
    }
    if (fileInput.current) fileInput.current.value = '';
  };

  const pickCover = async (f?: File | null) => {
    if (!f) return;
    try {
      patch({ cover: await fileToDataUrl(f, 640) });
    } catch {
      toast(t('Could not load image'));
    }
    if (coverInput.current) coverInput.current.value = '';
  };

  /** Rasm o'qiladi va matn "Bulk import" maydoniga tushadi: foydalanuvchi tekshirib, keyin qo'shadi */
  const scan = async (f?: File | null) => {
    if (!f) return;
    setScanning(true);
    try {
      const text = await scanImage(f, [draft.termLang, draft.defLang ?? 'uz-UZ']);
      if (!text) toast(t('No text found in the picture'));
      else {
        setBulk((b) => (b ? b + '\n' : '') + text);
        setBulkOpen(true);
        toast(t('Check the lines, then add them'));
      }
    } catch (e) {
      console.warn('scan failed', e);
      toast(t('Could not scan. Check your connection and try again.'));
    }
    setScanning(false);
    if (scanInput.current) scanInput.current.value = '';
  };

  const discard = () => {
    clearDraft(key);
    setDraft(original);
    setTagsText((original.tags ?? []).join(', '));
    setRestored(false);
  };

  const save = async (publish: boolean) => {
    const title = draft.title.trim();
    const cards = draft.cards
      .filter((c) => (publish ? c.term.trim() && c.def.trim() : c.term.trim() || c.def.trim()))
      .map((c) => ({ ...c, term: c.term.trim(), def: c.def.trim(), example: c.example?.trim() || undefined }));
    if (publish && !title) return toast(t('Add a title'));
    if (publish && cards.length < 2) return toast(t('Add at least 2 complete cards'));
    if (!publish && !title && !cards.length) return toast(t('Add a title'));

    if (publish) {
      const dup = duplicateTerms(cards);
      if (dup.length && !(await confirmDialog(t('Some words appear twice: {list}. Save anyway?', { list: dup.slice(0, 5).join(', ') }), t('Save anyway')))) return;
    }

    const now = Date.now();
    // o'chirilgan kartalar 30 kun tiklanadigan ro'yxatda turadi
    const kept = new Set(cards.map((c) => c.id));
    const gone = (existing?.cards ?? []).filter((c) => !kept.has(c.id) && (c.term || c.def)).map((c) => ({ ...c, removedAt: now }));
    const removed = [...gone, ...(draft.removed ?? []).filter((c) => !kept.has(c.id) && !isExpired(c.removedAt, now))];

    // so'z tubdan almashgan bo'lsa, eski natijani saqlash-saqlamaslik so'raladi
    if (publish && existing && !isDraft(existing)) {
      const progress = getState().progress;
      const changed = cards.filter((c) => {
        const before = existing.cards.find((x) => x.id === c.id);
        return before && progress[c.id] && isSubstantialChange(before, c);
      });
      if (changed.length && (await confirmDialog(t('{n} words changed a lot. Reset their progress?', { n: changed.length }), t('Reset progress'), false, t('Keep progress')))) resetProgress(changed);
    }

    const set: StudySet = {
      ...draft,
      title,
      description: draft.description.trim(),
      cards,
      removed: removed.length ? removed : undefined,
      status: publish ? (existing?.status === 'archived' ? 'archived' : undefined) : 'draft',
      updatedAt: now,
      ownerId: existing ? draft.ownerId : me.id,
      ownerName: existing ? draft.ownerName : me.name,
    };
    saved.current = true;
    saveSet(set);
    clearDraft(key);
    if (!publish) {
      toast(t('Draft saved'));
      nav('library', undefined, undefined, true);
      return;
    }
    toast(unpublished ? t('Set created') : t('Saved'));
    if (existing && !isDraft(existing)) toSet(set.id);
    else nav('set', set.id, undefined, true);
  };

  const filled = draft.cards.filter((c) => c.term.trim() && c.def.trim()).length;
  const duplicates = new Set(duplicateTerms(draft.cards).map((x) => x.toLowerCase()));
  const removedList = (draft.removed ?? []).filter((c) => !draft.cards.some((x) => x.id === c.id));
  const line = 'w-full border-0 border-b-2 border-[#d9dcf0] bg-transparent py-2 text-[18px] text-white outline-none placeholder:text-mute/60 focus:border-brand2';
  const caption = 'mt-1 block text-[13px] font-bold uppercase tracking-wider text-[#e3e6fb]';
  const groupTitle = 'px-5 pb-2 pt-5 text-[13px] font-bold uppercase tracking-wider text-mute';
  const group = 'divide-y divide-line bg-s2';
  const optionRow = 'flex items-center justify-between gap-3 px-5 py-4 text-[18px]';
  const pick = 'max-w-[55%] rounded-lg bg-s2 py-1 text-right font-bold text-brand2 outline-none';
  const section = 'flex w-full items-center justify-between text-left text-[18px] font-semibold';

  return (
    <section className="pb-36">
      <PageHeader
        title={existing ? t('Edit set') : bulkOpen && extra?.bulk ? t('Import terms') : t('Create a new set')}
        onBack={() => back()}
        right={
          <div className="flex">
            <button className="ib" aria-label={t('Set options')} onClick={() => setOptionsOpen(true)}>
              <Icon n="gear" s={26} />
            </button>
            <button className="ib" aria-label={t('Save')} onClick={() => void save(true)}>
              <Icon n="check" s={28} />
            </button>
          </div>
        }
      />
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => pickImage(e.target.files?.[0])} />
      <input ref={coverInput} type="file" accept="image/*" hidden aria-label={t('Cover image')} onChange={(e) => pickCover(e.target.files?.[0])} />
      <input ref={scanInput} type="file" accept="image/*" hidden aria-label={t('Scan document')} onChange={(e) => scan(e.target.files?.[0])} />
      <input ref={importInput} type="file" accept=".csv,.tsv,.txt,.xlsx" hidden aria-label={t('Import CSV / Excel file')} onChange={(e) => importFile(e.target.files?.[0])} />

      <div className="space-y-4 px-5">
        {restored && dirty && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-s2 px-4 py-3" role="status">
            <span className="text-[15px]">{t('Your unsaved changes were restored')}</span>
            <button className="btn-sm-sec !bg-s3" onClick={discard}>
              {t('Discard')}
            </button>
          </div>
        )}
        <label className="block">
          <input className={line + ' !border-brand'} placeholder={t('Subject, chapter, unit')} aria-label={t('Title')} value={draft.title} onChange={(e) => patch({ title: e.target.value })} />
          <span className={caption}>{t('Title')}</span>
        </label>
        <div className="flex items-center justify-between gap-3">
          <button className="flex items-center gap-2 text-[17px] font-bold text-brand2" disabled={scanning} onClick={() => scanInput.current?.click()}>
            <Icon n="expand" s={22} />
            {scanning ? t('Reading the document…') : t('Scan document')}
          </button>
          {!(descOpen || draft.description) && (
            <button className="text-[17px] font-bold text-brand2" onClick={() => setDescOpen(true)}>
              + {t('Description')}
            </button>
          )}
        </div>
        <label className={descOpen || draft.description ? 'block' : 'hidden'}>
          <textarea className={line + ' resize-none'} rows={2} placeholder={t('Description (optional)')} aria-label={t('Description')} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
          <span className={caption}>{t('Description')}</span>
        </label>

        {optionsOpen && (
          <div className="fixed inset-0 z-[80] overflow-y-auto bg-bg">
            <div className="mx-auto max-w-[760px] pb-16">
              <PageHeader title={t('Set options')} onBack={() => setOptionsOpen(false)} />
              <h3 className={groupTitle}>{t('Languages')}</h3>
              <div className={group}>
                {(
                  [
                    [t('Terms'), draft.termLang, (v: string) => patch({ termLang: v })],
                    [t('Definitions'), draft.defLang ?? 'uz-UZ', (v: string) => patch({ defLang: v })],
                  ] as const
                ).map(([label, value, set]) => (
                  <label key={label} className={optionRow}>
                    <span>{label}</span>
                    <select className={pick} value={value} onChange={(e) => set(e.target.value)}>
                      {LANGS.map(([c, n]) => (
                        <option key={c} value={c}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <h3 className={groupTitle}>{t('Privacy')}</h3>
              <div className={group}>
                <label className={optionRow}>
                  <span>{t('Visible to')}</span>
                  <select className={pick} value={draft.isPublic ? 'public' : 'private'} onChange={(e) => patch({ isPublic: e.target.value === 'public' })}>
                    <option value="private">{t('Just me')}</option>
                    <option value="public">{t('Everyone')}</option>
                  </select>
                </label>
                <div className={optionRow}>
                  <span>{t('Editable by')}</span>
                  <span className="text-mute">{t('Just me')}</span>
                </div>
                {draft.isPublic && (
                  <div className="px-5">
                    <SwitchRow label={t('Others may copy this set')} on={draft.allowCopy ?? true} onChange={(v) => patch({ allowCopy: v })} />
                  </div>
                )}
              </div>
              <h3 className={groupTitle}>{t('More')}</h3>
              <div className={group}>
                <label className={optionRow}>
                  <span>{t('Level')}</span>
                  <select className={pick} value={draft.level ?? ''} onChange={(e) => patch({ level: e.target.value || undefined })}>
                    {LEVELS.map(([k, label]) => (
                      <option key={k} value={k}>
                        {t(label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={optionRow}>
                  <span>{t('Category')}</span>
                  <select className={pick} value={draft.category ?? ''} onChange={(e) => patch({ category: e.target.value || undefined })}>
                    <option value="">{t('Not specified')}</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t(c)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={optionRow}>
                  <span>{t('Folder')}</span>
                  <select className={pick} value={draft.folderId ?? ''} onChange={(e) => patch({ folderId: e.target.value || null })}>
                    <option value="">{t('No folder')}</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block px-5 py-4">
                  <span className="mb-2 block">{t('Tags (comma separated)')}</span>
                  <input
                    className="inp !bg-bg !py-3"
                    value={tagsText}
                    aria-label={t('Tags (comma separated)')}
                    onChange={(e) => {
                      setTagsText(e.target.value);
                      const tags = parseTags(e.target.value);
                      patch({ tags: tags.length ? tags : undefined });
                    }}
                  />
                </label>
                <div className="px-5 py-4">
                  {draft.cover ? (
                    <div className="relative w-fit">
                      <img src={draft.cover} alt={t('Cover image')} className="max-h-36 rounded-2xl" />
                      <button className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-bad" aria-label={t('Remove cover')} onClick={() => patch({ cover: undefined })}>
                        <Icon n="x" s={16} />
                      </button>
                    </div>
                  ) : (
                    <button className="font-bold text-brand2" onClick={() => coverInput.current?.click()}>
                      {t('Add cover image')}
                    </button>
                  )}
                </div>
              </div>
              {existing && (
                <button
                  className="mt-4 w-full bg-s2 px-5 py-4 text-left text-[18px] font-semibold text-bad"
                  onClick={async () => {
                    if (!(await confirmDialog(t('Delete "{title}"? You can restore it within 30 days.', { title: existing.title }), t('Delete'), true))) return;
                    saved.current = true;
                    clearDraft(key);
                    deleteSet(existing.id);
                    toast(t('Moved to Recently deleted'));
                    toHome();
                  }}
                >
                  {t('Delete set')}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="rounded-3xl bg-s1 p-4">
          <button className={section} onClick={() => setBulkOpen((o) => !o)} aria-expanded={bulkOpen}>
            <span className="flex items-center gap-3">
              <Icon n="spark" s={22} cls="text-brand2" />
              {t('Bulk import')}
            </span>
            <Icon n={bulkOpen ? 'up' : 'down'} />
          </button>
          {bulkOpen && (
            <div className="mt-3 space-y-3">
              <p className="text-[15px] text-mute">{t('Paste one card per line: "term - definition", "term: definition", tab- or comma-separated.')}</p>
              <textarea className="inp resize-none" rows={6} placeholder={'apple - olma\nbook - kitob'} value={bulk} onChange={(e) => setBulk(e.target.value)} aria-label={t('Bulk import')} />
              <button className="btn !py-3" disabled={!parsed.length} onClick={addBulk}>
                {parsed.length ? t('Add {n} cards', { n: parsed.length }) : t('Add cards')}
              </button>
              <button className="btn-sec !bg-bg !py-3 !text-[16px]" onClick={() => importInput.current?.click()}>
                {t('Import CSV / Excel file')}
              </button>
              <p className="text-[13px] text-mute">{t('Columns: word, translation, example (optional).')}</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <h2 className="text-[22px] font-bold">{t('Cards')}</h2>
          <span className="text-[15px] text-mute">{t('{n} complete', { n: filled })}</span>
        </div>

        <ul className="space-y-3">
          {draft.cards.map((c, i) => (
            <li key={c.id} className="rounded-xl bg-s2 px-4 pb-4 pt-2">
              <div className="flex justify-end">
                <button className="ib !h-8 !w-8 text-mute" aria-label={t('Card options')} aria-expanded={more === c.id} onClick={() => setMore(more === c.id ? null : c.id)}>
                  <Icon n="more" s={18} />
                </button>
              </div>
              <label className="block">
                <input className={line} aria-label={t('Term')} value={c.term} onChange={(e) => setCard(c.id, { term: e.target.value })} />
                <span className={caption}>{t('Term')}</span>
              </label>
              <label className="mt-3 block">
                <input className={line} aria-label={t('Definition')} value={c.def} onChange={(e) => setCard(c.id, { def: e.target.value })} />
                <span className={caption}>{t('Definition')}</span>
              </label>
              {c.term.trim() && duplicates.has(c.term.trim().toLowerCase()) && <p className="mt-2 text-[14px] text-warn">{t('This word is already in the set')}</p>}
              <div className={more === c.id || c.example ? 'mt-3' : 'hidden'}>
                <input className={line + ' !text-[16px]'} placeholder={t('Example sentence (optional)')} aria-label={t('Example sentence (optional)')} value={c.example ?? ''} onChange={(e) => setCard(c.id, { example: e.target.value })} />
              </div>
              <div className={more === c.id ? 'mt-2 flex justify-end' : 'hidden'}>
                <button className="ib !h-9 !w-9" aria-label={t('Move up')} onClick={() => move(i, -1)} disabled={i === 0}>
                  <Icon n="up" s={20} />
                </button>
                <button className="ib !h-9 !w-9" aria-label={t('Move down')} onClick={() => move(i, 1)} disabled={i === draft.cards.length - 1}>
                  <Icon n="down" s={20} />
                </button>
                <button
                  className="ib !h-9 !w-9"
                  aria-label={t('Add image')}
                  onClick={() => {
                    fileFor.current = c.id;
                    fileInput.current?.click();
                  }}
                >
                  <Icon n="image" s={20} />
                </button>
                <button className="ib !h-9 !w-9 text-bad" aria-label={t('Delete card')} onClick={() => del(c.id)}>
                  <Icon n="trash" s={20} />
                </button>
              </div>
              {c.image && (
                <div className="relative mt-3 w-fit">
                  <img src={c.image} alt="" className="max-h-28 rounded-xl" />
                  <button className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-bad" aria-label={t('Remove image')} onClick={() => setCard(c.id, { image: undefined })}>
                    <Icon n="x" s={16} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>

        {removedList.length > 0 && (
          <div className="rounded-3xl bg-s1 p-4">
            <button className={section} onClick={() => setRemovedOpen((o) => !o)} aria-expanded={removedOpen}>
              {t('Removed cards ({n})', { n: removedList.length })}
              <Icon n={removedOpen ? 'up' : 'down'} />
            </button>
            {removedOpen && (
              <ul className="mt-3 space-y-2">
                {removedList.map(({ removedAt, ...c }) => (
                  <li key={c.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-[16px]">
                      {c.term} <span className="text-mute">— {c.def}</span>
                    </span>
                    <button className="btn-sm-sec" data-removed={removedAt} onClick={() => setDraft((d) => ({ ...d, cards: [...d.cards, c], removed: d.removed?.filter((x) => x.id !== c.id) }))}>
                      {t('Restore')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button className="fixed bottom-28 right-5 z-[60] grid h-16 w-16 place-items-center rounded-full bg-brand shadow-lg active:brightness-90 md:bottom-8" aria-label={t('Add card')} onClick={() => setDraft((d) => ({ ...d, cards: [...d.cards, blank()] }))}>
          <Icon n="plus" s={30} />
          <span className="sr-only">+ {t('Add card')}</span>
        </button>
        {unpublished && (
          <button className="btn-sec" onClick={() => void save(false)}>
            {t('Save as draft')}
          </button>
        )}
        <button className="btn" onClick={() => void save(true)}>
          {unpublished ? t('Create set') : t('Save changes')}
        </button>
      </div>
    </section>
  );
}
