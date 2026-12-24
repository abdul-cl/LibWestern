import Link from 'next/link';

interface Props {
  /** Campus wall times, as the date field writes them: `YYYY-MM-DDTHH:mm`. */
  value: string;
  min: string;
  max: string;
}

/** Picks a time without JavaScript, when the top bar's chip can't: a plain form that loads the page again. */
export default function TimeForm({ value, min, max }: Props) {
  return (
    <form className="spots-form" action="/spots" method="get">
      <label htmlFor="spots-at">Show seats for</label>
      <input id="spots-at" type="datetime-local" name="at" defaultValue={value} min={min} max={max} />
      <button type="submit">Show</button>
      <Link href="/spots">Now</Link>
    </form>
  );
}
