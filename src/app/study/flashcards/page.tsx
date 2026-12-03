'use client';

import Flashcards from '@/screens/Flashcards';
import { useRoute } from '@/lib/router';

export default function Page() {
  const r = useRoute();
  return <Flashcards id={r.id ?? ''} extra={r.extra} />;
}
