'use client';

import Blast from '@/screens/Blast';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <Blast id={r.id ?? ''} />;
}
