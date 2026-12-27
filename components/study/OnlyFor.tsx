import type { KeptFor } from '@/lib/access';
import Lock from './Lock';
import ThatsMe from './ThatsMe';

/** Where a place's seat chance would be, when nothing there is for the person looking: who it is for, and a way to say you are one of them. */
export default function OnlyFor({ keptFor }: { keptFor: KeptFor }) {
  return (
    <div className="onlyfor">
      <p className="onlyfor__who">
        <Lock />
        Only for {keptFor.who}
      </p>
      <ThatsMe {...keptFor} />
    </div>
  );
}
