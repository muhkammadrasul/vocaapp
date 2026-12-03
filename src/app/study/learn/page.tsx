'use client';

import Learn from '@/screens/Learn';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <Learn id={r.id ?? ''} />;
}
