interface Props {
  onClick(): void;
}

/** Round icon button that sends the camera back to the opening view. */
export default function ResetViewButton({ onClick }: Props) {
  return (
    <button type="button" className="reset-view" aria-label="Reset view" title="Reset view" onClick={onClick}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" />
      </svg>
    </button>
  );
}
