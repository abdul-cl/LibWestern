/**
 * The LibWestern mark: two open books side by side, their pages drawing a W, with a ribbon bookmark hanging between them.
 *
 * Hand-set on a 64 x 64 grid, and the only place the shapes live: Mark.tsx draws them in the page, and
 * scripts/make-icons.mjs turns them into the icon files. After a change here, run that script.
 */
export interface MarkDrawing {
  /** The ribbon where it hangs free. */
  ribbon: string;
  /** The ribbon behind the books, and the shadow they cast on it. */
  ribbonShade: string;
  /** One open book. The second is the same book, `step` units to the right. */
  pages: string;
  /** That book's left page, turned away from the light. */
  pagesShade: string;
  step: number;
}

/** From 48 px up: two separate books, each showing the edge of its page block under a gap that tightens at the spine. */
export const MARK: MarkDrawing = {
  ribbon: 'M30 33H34V52L32 49.5L30 52Z',
  ribbonShade: 'M31 19H33V33H34V36.25L33 35.5H31L30 36.25V33H31Z',
  pages:
    'M7 16Q14.5 21.5 19 30Q23.5 21.5 31 16V29Q23.5 34.5 19 43Q14.5 34.5 7 29Z' +
    'M7 30.5Q14.5 36 19 44.5Q23.5 36 31 30.5V33Q23.5 38.5 19 47Q14.5 38.5 7 33Z',
  pagesShade: 'M7 16Q14.5 21.5 19 30V43Q14.5 34.5 7 29Z' + 'M7 30.5Q14.5 36 19 44.5V47Q14.5 38.5 7 33Z',
  step: 26,
};

/** The same mark with whole pages, for sizes where the gap would be thinner than a pixel. */
export const MARK_PLAIN: MarkDrawing = {
  ...MARK,
  pages: 'M7 16Q14.5 21.5 19 30Q23.5 21.5 31 16V33Q23.5 38.5 19 47Q14.5 38.5 7 33Z',
  pagesShade: 'M7 16Q14.5 21.5 19 30V47Q14.5 38.5 7 33Z',
};

/**
 * For 16 to 32 px: one unbroken, steeper W. At 16 px four units are one pixel, so the outer edges, the centre and the
 * ribbon all fall between pixels instead of across them.
 */
export const MARK_SMALL: MarkDrawing = {
  ribbon: 'M28 36H36V56L32 52L28 56Z',
  ribbonShade: 'M28 28H36V36H28Z',
  pages: 'M4 11Q12 20 18 32Q24 20 32 11V27Q24 36 18 48Q12 36 4 27Z',
  pagesShade: 'M4 11Q12 20 18 32V48Q12 36 4 27Z',
  step: 28,
};
