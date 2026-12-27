/** Opens a study room's page on Western's booking site, where its times are picked and booked. `again`: it is in a list as well, where the keyboard gets to it. */
export default function BookNow({ name, url, free, again = false }: { name: string; url: string; free: boolean; again?: boolean }) {
  return (
    <a className={free ? 'book' : 'book book--later'} href={url} target="_blank" rel="noreferrer" aria-label={`Book now, ${name}`} tabIndex={again ? -1 : undefined}>
      Book now
    </a>
  );
}
