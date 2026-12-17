import type { BuildingSummary } from '@/lib/map/buildings';
import Section from './Section';

const words = (s: string) => s.replace(/-/g, ' ');

/** The building's study spots other than bookable rooms: noise, amenities, tips. */
export default function SpotInfoSection({ summary }: { summary: BuildingSummary }) {
  const spots = summary.views.filter(v => v.spot.kind !== 'bookable-room').map(v => v.spot);
  if (spots.length === 0) return null;
  return (
    <Section title="Spot info" hint={`${spots.length} ${spots.length === 1 ? 'spot' : 'spots'}`}>
      {() => (
        <ul className="spotinfo">
          {spots.map(s => (
            <li key={s.id} className="sinfo">
              <div className="sinfo__head">
                <span className="sinfo__name">{s.name}</span>
                {s.gem ? <span className="gem">hidden gem</span> : null}
              </div>
              <div className="sinfo__meta">
                {s.floor} · {s.noise} · {s.seats} seats
              </div>
              {s.amenities.length > 0 || (s.vibe?.length ?? 0) > 0 ? (
                <ul className="tags">
                  {s.amenities.map(a => (
                    <li key={a}>{words(a)}</li>
                  ))}
                  {s.vibe?.map(v => (
                    <li key={v} className="tags__vibe">
                      {words(v)}
                    </li>
                  ))}
                </ul>
              ) : null}
              {s.tip ? <p className="sinfo__tip">{s.tip}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
