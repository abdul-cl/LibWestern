import { MARK, MARK_PLAIN, type MarkDrawing } from './markPaths';

function Books({ drawing, className }: { drawing: MarkDrawing; className: string }) {
  return (
    <g className={className}>
      {[0, drawing.step].map(x => (
        <g key={x} transform={`translate(${x})`}>
          <path className="mark__pages" d={drawing.pages} />
          <path className="mark__pages-shade" d={drawing.pagesShade} />
        </g>
      ))}
    </g>
  );
}

/**
 * The mark without its tile, cropped to the books and 24px wide. Decorative: the wordmark beside it carries the name.
 * brand.css picks the plain or the fine drawing by how dense the screen is.
 */
export default function Mark() {
  return (
    <svg className="mark" viewBox="7 15 50 37.5" width="24" height="18" aria-hidden="true" focusable="false">
      <path className="mark__ribbon" d={MARK.ribbon} />
      <path className="mark__ribbon-shade" d={MARK.ribbonShade} />
      <Books drawing={MARK_PLAIN} className="mark__plain" />
      <Books drawing={MARK} className="mark__fine" />
    </svg>
  );
}
