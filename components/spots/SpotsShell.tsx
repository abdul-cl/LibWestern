'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useOptimistic, useTransition } from 'react';
import { spotsHref } from '@/components/spots/href';
import TopBar from '@/components/TopBar';
import { rememberPicked } from '@/lib/map/pickedTime';

interface Props {
  /** The picked time, or null for now. */
  at: string | null;
  children: ReactNode;
}

/** The map's top bar over the page. Its time chip changes at once; the page dims until the numbers for that time arrive. */
export default function SpotsShell({ at, children }: Props) {
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  const [shownAt, showAt] = useOptimistic(at);
  useEffect(() => rememberPicked(shownAt), [shownAt]);

  const onAt = (next: string | null) =>
    startTransition(() => {
      showAt(next);
      // As on the map, trying several times leaves nothing behind in the history: Back goes where you came from.
      router.replace(spotsHref(next), { scroll: false });
    });

  return (
    <>
      <TopBar at={shownAt} onAt={onAt} />
      <div aria-busy={loading}>{children}</div>
    </>
  );
}
