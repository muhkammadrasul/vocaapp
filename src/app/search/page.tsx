'use client';

import { Search } from '@/screens/Library';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <Search initial={r.extra?.q} by={r.id} />;
}
