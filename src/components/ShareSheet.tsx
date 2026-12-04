import { useEffect, useState } from 'react';
import { authMessage } from '../lib/cloud';
import { listShares, Share, shareWith, unshare } from '../lib/share';
import { useT } from '../lib/i18n';
import { Icon, Sheet, SwitchRow, toast } from './ui';

export default function ShareSheet({ setId, onClose }: { setId: string; onClose: () => void }) {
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

  return (
    <Sheet title={t('Share with a person')} onClose={onClose}>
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
