'use client';

import Test from '@/screens/Test';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <Test id={r.id ?? ''} />;
}
