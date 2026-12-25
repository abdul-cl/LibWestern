interface Props {
  onClick(): void;
}

/** Round compass button that sends the camera back to the opening view. */
export default function ResetViewButton({ onClick }: Props) {
  return (
    <button type="button" className="reset-view" aria-label="Reset view" onClick={onClick}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.2" />
        <path d="M12 5.8 15 12H9Z" fill="currentColor" />
        <path d="M12 18.2 9 12h6Z" />
      </svg>
      <span className="reset-view__tip" aria-hidden="true">
        Reset view
      </span>
    </button>
  );
}
