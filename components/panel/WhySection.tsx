import type { BuildingSummary } from '@/lib/map/buildings';
import { mainSpot } from '@/lib/map/panel';
import Section from './Section';

export default function WhySection({ summary }: { summary: BuildingSummary }) {
  const e = mainSpot(summary).estimate;
  return (
    <Section title="Why we think this">
      {() => (
        <>
          {e.why.length > 0 ? (
            <ul className="why">
              {e.why.map(w => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : null}
          <p className="pnote">Confidence: {e.confidence}</p>
          <p className="pnote">Seat chance is an estimate, not a headcount.</p>
        </>
      )}
    </Section>
  );
}
