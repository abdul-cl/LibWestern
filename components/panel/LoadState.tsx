import type { Lazy } from '@/lib/map/useLazy';

interface Props {
  res: Exclude<Lazy<unknown>, { status: 'ready' }>;
  /** What is being fetched, as in "Couldn't load study rooms". */
  what: string;
}

/** What a section says until its data is here: nothing before it is asked for, then a quiet wait or why it failed. */
export default function LoadState({ res, what }: Props) {
  if (res.status === 'idle') return null;
  return (
    <div className="pload" role="status">
      {res.status === 'loading' ? (
        <p className="pnote pload__wait">Loading {what}</p>
      ) : (
        <>
          <p className="pnote pnote--error">
            Couldn&apos;t load {what}. {res.message}
          </p>
          <button type="button" className="plink" onClick={res.retry}>
            Try again
          </button>
        </>
      )}
    </div>
  );
}
