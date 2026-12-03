import { useRef, useState } from 'react';
import { getState, newSetDraft, saveSet, useStore } from '../lib/store';
import { back, nav, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { fileToDataUrl, LANGS, parseBulk, uid } from '../lib/study';
import type { Card, StudySet } from '../types';
import { Empty, Icon, PageHeader, toast } from '../components/ui';

const blank = (): Card => ({ id: uid(), term: '', def: '' });

export default function Editor({ id, extra }: { id?: string; extra?: { bulk?: boolean } }) {
  const t = useT();
  const me = useStore((s) => s.profile);
  const folders = useStore((s) => s.folders);
  const existing = id ? getState().sets.find((x) => x.id === id) : undefined;

  const [draft, setDraft] = useState<StudySet>(() => {
    if (existing) return { ...existing, cards: existing.cards.map((c) => ({ ...c })) };
    const d = newSetDraft();
    d.cards = [blank(), blank(), blank()];
    return d;
  });
  const [bulkOpen, setBulkOpen] = useState(!!extra?.bulk);
  const [bulk, setBulk] = useState('');
  const fileFor = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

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

  const parsed = parseBulk(bulk);
  const addBulk = () => {
    if (!parsed.length) return toast(t('Nothing to import. Use "term - definition" on each line.'));
    setDraft((d) => {
      const cards = d.cards.filter((c) => c.term.trim() || c.def.trim());
      return { ...d, cards: [...cards, ...parsed.map((p) => ({ id: uid(), ...p }))] };
    });
    toast(t('{n} cards added', { n: parsed.length }));
    setBulk('');
    setBulkOpen(false);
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

  const save = () => {
    const title = draft.title.trim();
    const cards = draft.cards.filter((c) => c.term.trim() && c.def.trim()).map((c) => ({ ...c, term: c.term.trim(), def: c.def.trim(), example: c.example?.trim() || undefined }));
    if (!title) return toast(t('Add a title'));
    if (cards.length < 2) return toast(t('Add at least 2 complete cards'));
    const set: StudySet = { ...draft, title, description: draft.description.trim(), cards, updatedAt: Date.now(), ownerId: existing ? draft.ownerId : me.id, ownerName: existing ? draft.ownerName : me.name };
    saveSet(set);
    toast(existing ? t('Saved') : t('Set created'));
    if (existing) toSet(set.id);
    else nav('set', set.id, undefined, true);
  };

  const filled = draft.cards.filter((c) => c.term.trim() && c.def.trim()).length;

  return (
    <section className="pb-36">
      <PageHeader
        title={existing ? t('Edit set') : bulkOpen && extra?.bulk ? t('Import terms') : t('Create a new set')}
        onBack={() => back()}
        right={
          <button className="btn-sm" onClick={save}>
            {t('Save')}
          </button>
        }
      />
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => pickImage(e.target.files?.[0])} />

      <div className="space-y-4 px-5">
        <input className="inp" placeholder={t('Title, e.g. "Travel words"')} aria-label={t('Title')} value={draft.title} onChange={(e) => patch({ title: e.target.value })} />
        <textarea className="inp resize-none" rows={2} placeholder={t('Description (optional)')} aria-label={t('Description')} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-[14px] text-mute">{t('Term language (speech)')}</span>
            <select className="inp !py-3" value={draft.termLang} onChange={(e) => patch({ termLang: e.target.value })}>
              {LANGS.map(([c, n]) => (
                <option key={c} value={c}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[14px] text-mute">{t('Folder')}</span>
            <select className="inp !py-3" value={draft.folderId ?? ''} onChange={(e) => patch({ folderId: e.target.value || null })}>
              <option value="">{t('No folder')}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button type="button" role="switch" aria-checked={draft.isPublic} onClick={() => patch({ isPublic: !draft.isPublic })} className="flex w-full items-center justify-between rounded-2xl bg-s1 px-4 py-3.5 text-left">
          <span>
            <b className="block text-[18px]">{draft.isPublic ? t('Public') : t('Private')}</b>
            <span className="text-[14px] text-mute">{draft.isPublic ? t('Anyone can find and study this set.') : t('Only you can see this set.')}</span>
          </span>
          <span className={`relative h-8 w-14 rounded-full transition ${draft.isPublic ? 'bg-ok' : 'bg-s3'}`}>
            <i className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${draft.isPublic ? 'left-7' : 'left-1'}`} />
          </span>
        </button>

        <div className="rounded-3xl bg-s1 p-4">
          <button className="flex w-full items-center justify-between text-left text-[18px] font-semibold" onClick={() => setBulkOpen((o) => !o)} aria-expanded={bulkOpen}>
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
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <h2 className="text-[22px] font-bold">{t('Cards')}</h2>
          <span className="text-[15px] text-mute">{t('{n} complete', { n: filled })}</span>
        </div>

        <ul className="space-y-3">
          {draft.cards.map((c, i) => (
            <li key={c.id} className="rounded-3xl bg-s2 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-s3 text-[15px] font-bold">{i + 1}</span>
                <div className="flex">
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
              </div>
              <div className="space-y-2">
                <input className="inp !bg-bg !py-3" placeholder={t('Term')} aria-label={t('Term')} value={c.term} onChange={(e) => setCard(c.id, { term: e.target.value })} />
                <input className="inp !bg-bg !py-3" placeholder={t('Definition')} aria-label={t('Definition')} value={c.def} onChange={(e) => setCard(c.id, { def: e.target.value })} />
                <input className="inp !bg-bg !py-2.5 !text-[16px]" placeholder={t('Example sentence (optional)')} aria-label={t('Example sentence (optional)')} value={c.example ?? ''} onChange={(e) => setCard(c.id, { example: e.target.value })} />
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

        <button className="btn-sec" onClick={() => setDraft((d) => ({ ...d, cards: [...d.cards, blank()] }))}>
          + {t('Add card')}
        </button>
        <button className="btn" onClick={save}>
          {existing ? t('Save changes') : t('Create set')}
        </button>
      </div>
    </section>
  );
}
