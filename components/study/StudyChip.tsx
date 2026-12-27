'use client';

import Drop from '@/components/topbar/Drop';
import { PROGRAMS } from '@/data/programs';
import { isAnyone, type Me, meName } from '@/lib/access';
import type { ProgramId } from '@/lib/types';
import { setMe, useMe } from '@/lib/useMe';

interface Props {
  /** What the server knew when it made the page (see useMe). */
  sent?: string;
  /** In the phone's sheet (see Drop). */
  low?: boolean;
}

const CHIP = 'Your program';
const QUESTION = 'What do you study?';

function toggled(programs: Me['programs'], id: ProgramId): Set<ProgramId> {
  const next = new Set(programs);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** Asks what someone studies, since some study spaces are kept for one program: those of theirs then count for them. */
export default function StudyChip({ sent, low }: Props) {
  const me = useMe(sent);
  const name = meName(me);
  return (
    <Drop label={name ?? CHIP} spoken={name ? `${CHIP}, ${name}` : CHIP} chosen={!isAnyone(me)} title={QUESTION} low={low}>
      <p className="drop__lead">Some study spaces are kept for one program. Pick yours, and its spaces count for you too.</p>
      <div className="drop__picks">
        {PROGRAMS.map(p => (
          <button key={p.id} type="button" className="drop__pick" aria-pressed={me.programs.has(p.id)} onClick={() => setMe({ ...me, programs: toggled(me.programs, p.id) })}>
            {p.name}
          </button>
        ))}
      </div>
      <button type="button" className="drop__pick" aria-pressed={me.graduate} onClick={() => setMe({ ...me, graduate: !me.graduate })}>
        I&apos;m a graduate student
      </button>
    </Drop>
  );
}
