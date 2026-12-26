/** Opens a study room's page on Western's booking site, where its times are picked and booked. */
export default function BookNow({ name, url, free }: { name: string; url: string; free: boolean }) {
  return (
    <a className={free ? 'book' : 'book book--later'} href={url} target="_blank" rel="noreferrer" aria-label={`Book now, ${name}`}>
      Book now
    </a>
  );
}
