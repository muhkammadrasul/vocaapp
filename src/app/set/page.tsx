'use client';

import SetPage from '@/screens/SetPage';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <SetPage id={r.id ?? ''} />;
}
