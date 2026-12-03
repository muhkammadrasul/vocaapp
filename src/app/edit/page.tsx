'use client';

import Editor from '@/screens/Editor';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <Editor id={r.id} extra={r.extra} />;
}
