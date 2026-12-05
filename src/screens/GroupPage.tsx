import { useEffect, useState } from 'react';
import { addGroupSet, deleteGroup, Group, groupContent, groupPeople, GroupSet, inviteLink, leaveGroup, myGroups, Person, removeGroupSet } from '../lib/groups';
import { authMessage, cloudEnabled } from '../lib/cloud';
import { back, nav } from '../lib/router';
import { useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { isActive } from '../lib/library';
import { isUuid } from '../lib/sync';
import { confirmDialog, Empty, Icon, PageHeader, SetThumb, Sheet, toast } from '../components/ui';

export default function GroupPage({ id }: { id: string }) {
  const t = useT();
  const me = useStore((s) => s.profile);
  const sets = useStore((s) => s.sets);
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [people, setPeople] = useState<Person[]>([]);
  const [content, setContent] = useState<GroupSet[]>([]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const g = (await myGroups()).find((x) => x.id === id) ?? null;
      if (g) {
        const [p, c] = await Promise.all([groupPeople(id), groupContent(id)]);
        setPeople(p);
        setContent(c);
      }
      setGroup(g);
      setError('');
    } catch (e) {
      setError(t(authMessage(e)));
    }
  };
  useEffect(() => {
    if (cloudEnabled && !me.guest) void load();
    else setGroup(null);
  }, [id, me.id]);

  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await load();
    } catch (e) {
      toast(t(authMessage(e)));
    }
  };

  if (group === undefined)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <p className={`py-10 text-center ${error ? 'text-bad' : 'text-mute'}`}>{error || '…'}</p>
      </>
    );
  if (!group)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('Group not found')} />
      </>
    );

  const list = group.kind === 'group' ? 'groups' : 'classes';
  const mayAdd = group.kind === 'group' || group.is_owner;
  // o'zimning, bazaga yuboriladigan to'plamlarim
  const mine = sets.filter((s) => isActive(s) && !s.external && s.ownerId === me.id && isUuid(s.id) && s.cards.length > 0 && !content.some((x) => x.set_id === s.id));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(group.code!));
      toast(t('Link copied'));
    } catch {
      toast(t('Copy failed'));
    }
  };

  return (
    <section className="pb-32">
      <PageHeader title={group.name} onBack={() => back(list)} />
      <div className="space-y-4 px-5">
        {group.code && (
          <div className="rounded-3xl bg-s1 p-4">
            <p className="text-[14px] text-mute">{t('Invite code')}</p>
            <p className="mb-3 select-all text-[28px] font-extrabold tracking-widest">{group.code}</p>
            <button className="btn-sec !py-3" onClick={copy}>
              {t('Copy invite link')}
            </button>
          </div>
        )}

        <h2 className="pt-2 text-[20px] font-bold">{t('Sets: {n}', { n: content.length })}</h2>
        {mayAdd && (
          <button className="btn" onClick={() => setAdding(true)}>
            + {t('Add a set')}
          </button>
        )}
        {content.length === 0 && <p className="text-mute">{t('Nothing here yet')}</p>}
        <ul className="grid gap-3 lg:grid-cols-2">
          {content.map((x) => (
            <li key={x.set_id} className="flex min-w-0 items-center rounded-3xl bg-s2 pr-2">
              <button className="flex min-w-0 flex-1 items-center gap-3 p-4 text-left" onClick={() => nav('set', x.set_id)}>
                <SetThumb />
                <span className="min-w-0">
                  <b className="block truncate text-[18px]">{x.title}</b>
                  <span className="block truncate text-[14px] text-mute">
                    {t('{n} cards', { n: x.cards })}
                    {x.owner_username && ` · @${x.owner_username}`}
                  </span>
                </span>
              </button>
              {x.can_remove && (
                <button className="ib shrink-0 text-mute" aria-label={t('Remove')} onClick={() => act(() => removeGroupSet(id, x.set_id))}>
                  <Icon n="x" s={18} />
                </button>
              )}
            </li>
          ))}
        </ul>

        <h2 className="pt-2 text-[20px] font-bold">{t('Members: {n}', { n: people.length })}</h2>
        <ul className="space-y-2">
          {people.map((p) => (
            <li key={p.username} className="flex items-center gap-3 rounded-2xl bg-s1 px-4 py-2.5">
              <span className="min-w-0 flex-1 truncate">
                {p.full_name ? `${p.full_name} · ` : ''}@{p.username}
                {p.is_owner && <span className="text-[13px] text-gold"> · {group.kind === 'class' ? t('Teacher') : t('Creator')}</span>}
              </span>
              {group.is_owner && !p.is_owner && (
                <button
                  className="ib text-bad"
                  aria-label={t('Remove')}
                  onClick={async () => {
                    if (await confirmDialog(t('Remove @{name}?', { name: p.username }), t('Remove'), true)) void act(() => leaveGroup(id, p.user_id!));
                  }}
                >
                  <Icon n="x" s={18} />
                </button>
              )}
            </li>
          ))}
        </ul>

        <button
          className="btn-sec !text-bad"
          onClick={async () => {
            const owner = group.is_owner;
            if (!(await confirmDialog(owner ? t('Delete “{name}” for everyone?', { name: group.name }) : t('Leave “{name}”?', { name: group.name }), owner ? t('Delete') : t('Leave'), true))) return;
            try {
              await (owner ? deleteGroup(id) : leaveGroup(id));
              nav(list, undefined, undefined, true);
            } catch (e) {
              toast(t(authMessage(e)));
            }
          }}
        >
          {group.is_owner ? t('Delete') : t('Leave')}
        </button>
      </div>

      {adding && (
        <Sheet title={t('Add a set')} onClose={() => setAdding(false)}>
          <p className="mb-3 text-[14px] text-mute">{t('Members will be able to see and study it.')}</p>
          {mine.length === 0 && <p className="text-mute">{t('You have no other sets to add.')}</p>}
          <ul className="space-y-2">
            {mine.map((s) => (
              <li key={s.id}>
                <button
                  className="w-full truncate rounded-2xl bg-s2 px-4 py-3 text-left font-semibold"
                  onClick={() => {
                    setAdding(false);
                    void act(() => addGroupSet(id, s.id));
                  }}
                >
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </section>
  );
}
