import type { SVGProps } from "react";

/** Icons Vesper doesn't include, drawn on its 24px grid with 1.5px square strokes. */
function Svg(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      {...props}
    />
  );
}

/** an open book */
export function OpenBookIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M12 6.5C10 5.2 7 4.8 3.75 5v13c3.25-.2 6.25.2 8.25 1.5 2-1.3 5-1.7 8.25-1.5V5c-3.25-.2-6.25.2-8.25 1.5Z" />
      <path d="M12 6.5v12.75" />
    </Svg>
  );
}

/** three spines on a shelf */
export function ShelfIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M3 20.25h18" />
      <path d="M5.25 20V6.75h3.5V20" />
      <path d="M8.75 20V4.75h3.5V20" />
      <path d="m14.4 7.4 3.35-.9 3.2 12.9-3.35.85Z" />
    </Svg>
  );
}

export function QuoteIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M4.75 18.25v-6.5h4.5v6.5h-4.5ZM4.75 11.75c0-3.5 1.25-5.5 4.5-6.5" />
      <path d="M14.75 18.25v-6.5h4.5v6.5h-4.5ZM14.75 11.75c0-3.5 1.25-5.5 4.5-6.5" />
    </Svg>
  );
}

/** bars per month */
export function YearIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M3 20.25h18" />
      <path d="M5.75 17v-5M9.75 17V8M13.75 17v-7M17.75 17V5" />
    </Svg>
  );
}

export function HeadphonesIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M4.75 16v-3.5a7.25 7.25 0 0 1 14.5 0V16" />
      <path d="M4.75 13.75h3.5v6h-3.5zM15.75 13.75h3.5v6h-3.5z" />
    </Svg>
  );
}

export function TabletIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M5.75 3.75h12.5v16.5H5.75z" />
      <path d="M10.5 17.25h3" />
    </Svg>
  );
}

export function PaperbackIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M6.75 3.75h11.5v16.5H6.75z" />
      <path d="M9.25 3.75v16.5" />
    </Svg>
  );
}

/** Shelf's mark: three spines in genre colors, standing on a shelf drawn in the logo's color */
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect
        x="3"
        y="6"
        width="4"
        height="14"
        rx="0.75"
        style={{ fill: "var(--genre-fiction)" }}
      />
      <rect
        x="8"
        y="3"
        width="5"
        height="17"
        rx="0.75"
        style={{ fill: "var(--genre-history)" }}
      />
      <rect
        x="14.4"
        y="5.6"
        width="4"
        height="14.4"
        rx="0.75"
        transform="rotate(-12 16.4 20)"
        style={{ fill: "var(--genre-sff)" }}
      />
      <rect x="2" y="20.5" width="20" height="1.5" fill="currentColor" />
    </svg>
  );
}

export function MinusIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M5 12h14" />
    </Svg>
  );
}
