import { useEffect, useState } from 'react';
import { leaderboard, LeaderRow } from '../lib/cloud';
import { useT } from '../lib/i18n';
import { fmtTime } from '../lib/study';
import { useStore } from '../lib/store';

export default function Leaderboard({ setId, refreshKey = 0 }: { setId: string; refreshKey?: number }) {
  const t = useT();
  const matches = useStore((s) => s.matches);
  const [rows, setRows] = useState<LeaderRow[]>([]);
  const [global, setGlobal] = useState(false);

  useEffect(() => {
    let live = true;
    leaderboard(setId).then((r) => {
      if (live) {
        setRows(r.rows);
        setGlobal(r.global);
      }
    });
    return () => {
      live = false;
    };
  }, [setId, refreshKey, matches.length]);

  if (!rows.length) return null;
  return (
    <div className="panel">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[20px] font-bold">{t('Match leaderboard')}</h3>
        <span className="text-[13px] text-mute">{global ? t('Global') : t('This device')}</span>
      </div>
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center gap-3 text-[17px]">
            <span className={`grid h-7 w-7 place-items-center rounded-full text-[14px] font-bold ${i === 0 ? 'bg-gold text-black' : 'bg-s3'}`}>{i + 1}</span>
            <span className="flex-1 truncate">{r.name}</span>
            {r.pairs && <span className="text-[13px] text-mute">{t('{n} pairs', { n: r.pairs })}</span>}
            <b className="tabular-nums">{fmtTime(r.ms)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
