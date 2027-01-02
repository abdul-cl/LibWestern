import { HEIGHTS_CREDIT, HEIGHTS_LICENCE, MAP_CREDIT, MAP_LICENCE } from '@/lib/map/credits';

/** Whose data the map is, which has to stay on it: the outlines and the buildings' heights. */
export default function Attribution() {
  return (
    <p className="attribution">
      <a href={MAP_LICENCE} target="_blank" rel="noreferrer">
        {MAP_CREDIT}
      </a>
      ,{' '}
      <a href={HEIGHTS_LICENCE} target="_blank" rel="noreferrer" title={HEIGHTS_CREDIT} aria-label={HEIGHTS_CREDIT}>
        Ontario
      </a>
    </p>
  );
}
