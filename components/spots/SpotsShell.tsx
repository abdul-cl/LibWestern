'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useOptimistic, useTransition } from 'react';
import { spotsHref } from '@/components/spots/href';
import TopBar from '@/components/TopBar';
import { meText } from '@/lib/access';
import { rememberPicked } from '@/lib/map/pickedTime';
import { useMe } from '@/lib/useMe';

interface Props {
  /** The picked time, or null for now. */
  at: string | null;
  /** What the person looking studies, as the page has it (meText). */
  studies: string;
  children: ReactNode;
}

/** The map's top bar over the page. Its chips change at once; the page dims until the numbers for that arrive. */
export default function SpotsShell({ at, studies, children }: Props) {
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  const [shownAt, showAt] = useOptimistic(at);
  useEffect(() => rememberPicked(shownAt), [shownAt]);

  // Said here, or on the map since this page was made: which places count is worked out on the server.
  const says = meText(useMe(studies));
  useEffect(() => {
    if (says !== studies) startTransition(() => router.refresh());
  }, [says, studies, router]);

  const onAt = (next: string | null) =>
    startTransition(() => {
      showAt(next);
      // As on the map, trying several times leaves nothing behind in the history: Back goes where you came from.
      router.replace(spotsHref(next), { scroll: false });
    });

  return (
    <>
      <TopBar at={shownAt} onAt={onAt} studies={studies} />
      <div aria-busy={loading}>{children}</div>
    </>
  );
}
