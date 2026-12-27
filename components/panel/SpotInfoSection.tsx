import type { BuildingSummary } from '@/lib/map/buildings';
import Section from './Section';
import { goodToKnow } from './spotFacts';

/** What to expect at the building's spots other than its bookable rooms: noise, seats, amenities and tips. */
export default function SpotInfoSection({ summary }: { summary: BuildingSummary }) {
  const spots = summary.views.filter(v => v.spot.kind !== 'bookable-room').map(v => v.spot);
  if (spots.length === 0) return null;
  return (
    <Section title="Good to know">
      {() => (
        <ul>
          {goodToKnow(spots, summary).map(e => (
            <li key={e.ids[0]} className="fact">
              {e.name ? <h4 className="fact__name">{e.name}</h4> : null}
              {e.tip ? <p className="fact__tip">{e.tip}</p> : null}
              <p className="fact__facts">{e.facts}</p>
              {e.bookAt ? (
                <a className="plink" href={e.bookAt} target="_blank" rel="noreferrer">
                  Book a room
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
