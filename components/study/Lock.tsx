/** A small padlock: a place that is kept for some students, not for the one looking. */
const Lock = () => (
  <svg className="lock" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
    <path d="M3.75 5.25V3.75a2.25 2.25 0 0 1 4.5 0v1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <rect x="2" y="5.25" width="8" height="5.5" rx="1.25" fill="currentColor" />
  </svg>
);

export default Lock;
