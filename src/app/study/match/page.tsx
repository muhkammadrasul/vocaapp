'use client';

import Match from '@/screens/Match';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <Match id={r.id ?? ''} />;
}
