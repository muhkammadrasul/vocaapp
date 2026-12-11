import { useEffect, useState } from 'react';
import { authMessage } from '../lib/cloud';
import { copyLink, listShares, ownerUrl, sendLink, Share, shareWith, unshare } from '../lib/share';
import { getState } from '../lib/store';
import { useT } from '../lib/i18n';
import { Icon, Sheet, SwitchRow, toast } from './ui';

export default function ShareSheet({ setId, title, isPublic, onClose }: { setId: string; title: string; isPublic: boolean; onClose: () => void }) {
  const t = useT();
  const [list, setList] = useState<Share[] | null>(null);
  const [name, setName] = useState('');
  const [canCopy, setCanCopy] = useState(false);
  const [busy, setBusy] = useState(false);

  const fail = (e: unknown) => toast(t(authMessage(e)));
  const load = () => listShares(setId).then(setList, fail);
  useEffect(() => {
    void load();
  }, [setId]);

  const sent = async (p: Promise<'shared' | 'copied' | 'failed'>) => {
    const r = await p;
    if (r === 'copied') toast(t('Link copied'));
    else if (r === 'failed') toast(t('Copy failed'));
  };

  return (
    <Sheet title={t('Share')} onClose={onClose}>
      <div className="mb-4 space-y-2">
        {isPublic ? (
          <button className="btn-sec !py-3" onClick={() => sent(copyLink(setId, title))}>
            {t('Share link')}
          </button>
        ) : (
          <p className="rounded-2xl bg-s2 px-4 py-3 text-[15px] text-mute">{t('This set is private: only the people you add below can open it. To share it by link, make it public in Edit set.')}</p>
        )}
        <button className="btn-sec !py-3" onClick={() => sent(sendLink(ownerUrl(getState().profile.id), t('My sets')))}>
          {t('Share all my public sets')}
        </button>
      </div>
      <h4 className="mb-2 font-semibold">{t('Share with a person')}</h4>
      <form
        className="space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            if (await shareWith(setId, name, canCopy)) {
              setName('');
              toast(t('Shared'));
            } else toast(t('User not found'));
            await load();
          } catch (err) {
            fail(err);
          }
          setBusy(false);
        }}
      >
        <input className="inp !bg-bg" required placeholder={t('Username')} aria-label={t('Username')} value={name} autoCapitalize="off" onChange={(e) => setName(e.target.value)} />
        <SwitchRow label={t('Others may copy this set')} on={canCopy} onChange={setCanCopy} cls="py-1" />
        <button className="btn !py-3" disabled={busy || !name.trim()}>
          {t('Share')}
        </button>
      </form>
      <ul className="mt-3 space-y-2">
        {list?.map((x) => (
          <li key={x.user_id} className="flex items-center gap-3 rounded-2xl bg-s2 px-4 py-2">
            <span className="min-w-0 flex-1 truncate">
              @{x.username}
              {x.can_copy && <span className="text-[13px] text-mute"> · {t('may copy')}</span>}
            </span>
            <button className="ib text-bad" aria-label={t('Remove')} onClick={() => unshare(setId, x.user_id).then(load, fail)}>
              <Icon n="x" s={18} />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
