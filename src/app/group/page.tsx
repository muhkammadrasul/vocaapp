'use client';

import GroupPage from '@/screens/GroupPage';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <GroupPage id={r.id ?? ''} />;
}
