import { confidenceText } from '@/lib/confidence';
import type { BuildingSummary } from '@/lib/map/buildings';
import { headlineSpot } from '@/lib/map/panel';
import Section from './Section';

/** The reasons behind the headline figure, and how far to trust it. */
export default function WhySection({ summary }: { summary: BuildingSummary }) {
  const { status, why, confidence } = summary.best;
  const reasons = status === 'closed' && why.length === 0 ? ['Its posted opening hours'] : why;
  const hall = headlineSpot(summary).spot.profile === 'lecture-hall';
  return (
    <Section title="What this is based on">
      {() => (
        <>
          {reasons.length > 0 ? (
            <ul className="why">
              {reasons.map(w => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : null}
          {status === 'closed' ? null : (
            <p className="pnote">{confidenceText(confidence)}, not a headcount.{hall ? null : ' It goes by the hour, the weekday and the time of term.'}</p>
          )}
        </>
      )}
    </Section>
  );
}
