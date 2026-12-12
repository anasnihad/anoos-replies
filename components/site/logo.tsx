// The ANOOS SH R mark: a thin four-point spark with two shorter diagonal rays,
// like a point of light. Drawn as filled tapered rays so it stays sharp at any
// size and takes the text colour.
export const LOGO_PATH =
  "M32 60L30.3 32L32 4L33.7 32Z" +
  "M60 32L32 33.7L4 32L32 30.3Z" +
  "M42.61 42.61L31.12 32.88L21.39 21.39L32.88 31.12Z" +
  "M21.39 42.61L31.12 31.12L42.61 21.39L32.88 32.88Z";
export const LOGO_VIEWBOX = "2 2 60 60";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} fill="currentColor" aria-hidden="true" className={className}>
      <path d={LOGO_PATH} />
    </svg>
  );
}
