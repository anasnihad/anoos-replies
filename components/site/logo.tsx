// The Anoos Replies mark: a speech bubble with three dots cut out, the way a
// reply is drawn while it is being typed.
const RING = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const BUBBLE =
  "M18 8H46A12 12 0 0 1 58 20V34A12 12 0 0 1 46 46H29L17 57V46A12 12 0 0 1 6 34V20A12 12 0 0 1 18 8Z";

export const LOGO_PATH = `${BUBBLE}${RING(20, 27, 4)}${RING(32, 27, 4)}${RING(44, 27, 4)}`;
export const LOGO_VIEWBOX = "4 6 56 53";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  );
}
