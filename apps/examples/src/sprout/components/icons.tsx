/**
 * Icons Vesper doesn't have, drawn in its style: a 24×24 grid, 1.25-unit lines,
 * square ends and corners cut at 45° (bevel joins). Plant silhouettes give each
 * growth form its own outline above a shared pot.
 */
import type { ComponentProps } from "react";

import type { GrowthForm } from "../lib/model";

type IconProps = Omit<ComponentProps<"svg">, "children"> & { size?: number };

function Svg({
  size = 20,
  ...props
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    />
  );
}

const line = {
  stroke: "currentColor",
  strokeWidth: 1.25,
  strokeLinejoin: "bevel",
  strokeLinecap: "square",
  fill: "none",
} as const;

/** A leaf as a bevelled polygon: from its base, `length` long and `width` wide, tilted `angle` degrees from vertical. */
function leaf(
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
) {
  const rad = (angle * Math.PI) / 180;
  const point = (across: number, along: number) => {
    // along runs up the leaf (screen y decreases), across to its right
    const px = x + across * Math.cos(rad) + along * Math.sin(rad);
    const py = y + across * Math.sin(rad) - along * Math.cos(rad);
    return `${px.toFixed(2)} ${py.toFixed(2)}`;
  };
  const half = width / 2;
  return [
    `M${point(0, 0)}`,
    `L${point(half, length * 0.3)}`,
    `L${point(half * 0.75, length * 0.72)}`,
    `L${point(0, length)}`,
    `L${point(-half * 0.75, length * 0.72)}`,
    `L${point(-half, length * 0.3)}`,
    "Z",
  ].join("");
}

/** An octagon for a near-round leaf, with Vesper's 45° corners in place of a circle. */
function octagon(cx: number, cy: number, r: number) {
  const c = r * 0.42;
  return [
    `M${cx - c} ${cy - r}H${cx + c}L${cx + r} ${cy - c}V${cy + c}`,
    `L${cx + c} ${cy + r}H${cx - c}L${cx - r} ${cy + c}V${cy - c}Z`,
  ].join("");
}

/** The pot every silhouette stands in. */
const POT = "M6.5 15.5H17.5V17.5H6.5Z M7.5 17.5L8.6 21.5H15.4L16.5 17.5";

const FORMS: Record<GrowthForm, string> = {
  // Monstera: two big split leaves
  split: [
    "M11 15.5L9.5 10.5 M13 15.5L15 9.8",
    leaf(9.5, 10.5, 8.5, 7.5, -38),
    "M5.4 8.6L7.6 7.9 M6.9 4.6L8.4 6.1",
    leaf(15, 9.8, 8.5, 7.5, 42),
    "M18.9 8.1L16.8 7.3 M17.5 4.2L16.1 5.8",
  ].join(""),
  // snake plant, ZZ: tall upright blades
  upright: [
    leaf(12, 15.5, 13.5, 3, 0),
    leaf(10.6, 15.5, 10.5, 3, -18),
    leaf(13.4, 15.5, 10.5, 3, 18),
  ].join(""),
  // pothos, philodendron, string of pearls: a mound with vines over the rim
  trailing: [
    leaf(10, 15.5, 5.5, 4.5, -30),
    leaf(12, 15.5, 6.5, 4.5, 0),
    leaf(14, 15.5, 5.5, 4.5, 30),
    "M6.5 15.5L4.5 18.5L4 22 M17.5 15.5L19.5 18L20 20.5",
    leaf(4.6, 18.4, 2.6, 2.2, -120),
    leaf(19.5, 18, 2.6, 2.2, 120),
  ].join(""),
  // ferns, spider plant: arching fronds
  fern: [
    "M12 15.5L12 3",
    "M11.4 15.5Q9 8 3.5 6.5",
    "M12.6 15.5Q15 8 20.5 6.5",
    "M10.8 15.5Q7 12 2.5 12.5",
    "M13.2 15.5Q17 12 21.5 12.5",
  ].join(""),
  // fiddle-leaf fig, rubber plant: big leaves climbing a bare trunk
  tree: [
    "M12 15.5L12 7",
    leaf(12, 12.2, 6.8, 4.8, 42),
    leaf(12, 9.8, 6.8, 4.8, -42),
    leaf(12, 7, 6, 4.6, 0),
  ].join(""),
  // peace lily, calathea, alocasia: broad leaves on stems
  broadleaf: [
    "M12 15.5L12 9 M10.8 15.5L7.8 11 M13.2 15.5L16.2 11",
    leaf(12, 9, 7, 5.5, 0),
    leaf(7.8, 11, 6.5, 5, -42),
    leaf(16.2, 11, 6.5, 5, 42),
  ].join(""),
  // calathea, prayer plant: broad round leaves on short stems, each with its midrib
  round: [
    "M12 15.5L12 10 M11 15.5L7.5 11.5 M13 15.5L16.5 11.5",
    octagon(12, 6.5, 4),
    "M12 10.2L12 3.2",
    octagon(6, 9.6, 3.3),
    "M7.6 11.3L4.1 7.8",
    octagon(18, 9.6, 3.3),
    "M16.4 11.3L19.9 7.8",
  ].join(""),
  // pilea, peperomia: round leaves on long stalks
  coin: [
    "M12 15.5L12 7.6 M11.5 15.5L7 10.6 M12.5 15.5L17 10.6 M11 15.5L5.6 15 M13 15.5L18.4 15",
    octagon(12, 5.4, 2.2),
    octagon(5.6, 8.9, 2.1),
    octagon(18.4, 8.9, 2.1),
    octagon(3.6, 13.4, 1.9),
    octagon(20.4, 13.4, 1.9),
  ].join(""),
  // aloe, jade: a rosette of thick pointed leaves
  succulent: [
    leaf(12, 15.5, 11.5, 3.2, 0),
    leaf(11, 15.5, 9.5, 3.2, -28),
    leaf(13, 15.5, 9.5, 3.2, 28),
    leaf(10.2, 15.5, 7, 3, -58),
    leaf(13.8, 15.5, 7, 3, 58),
  ].join(""),
  // barrel cactus: a ribbed dome with spines
  cactus: [
    "M7.5 15.5L7.5 10.5L9.5 7.8L12 7L14.5 7.8L16.5 10.5L16.5 15.5",
    "M12 7L12 15.5 M9.8 8.2L9.8 15.5 M14.2 8.2L14.2 15.5",
    "M12 5V4 M9 6.2L8.4 5.4 M15 6.2L15.6 5.4 M6.4 9.6L5.6 9.2 M17.6 9.6L18.4 9.2",
  ].join(""),
  // parlor palm: arching feathered fronds
  palm: [
    "M12 15.5Q11.5 9 12 2.5 M11.5 15.5Q8 10 3.5 8.5 M12.5 15.5Q16 10 20.5 8.5",
    "M12 6L10 4.8 M12 6L14 4.8 M11.9 9.5L9.8 8.4 M11.9 9.5L14 8.4",
    "M6.5 9.4L6.9 7.6 M6.5 9.4L5.2 10.6 M9.2 11.2L9.4 9.4 M9.2 11.2L7.8 12.2",
    "M17.5 9.4L17.1 7.6 M17.5 9.4L18.8 10.6 M14.8 11.2L14.6 9.4 M14.8 11.2L16.2 12.2",
  ].join(""),
};

export function PlantGlyph({
  form,
  ...props
}: IconProps & { form: GrowthForm }) {
  return (
    <Svg {...props}>
      <path d={FORMS[form]} {...line} />
      <path d={POT} {...line} />
    </Svg>
  );
}

/** Sprout's mark: a seedling with two filled leaves. */
export function SproutMark(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M11.25 8.5H12.75V21.5H11.25Z M11.25 13H7.25L3.5 9.25V5.25H7.5L11.25 9Z M12.75 11.25V7.25L16.75 3.25H21V7.5L17.25 11.25Z"
        fill="currentColor"
      />
    </Svg>
  );
}

export function DropIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M12 2.8L17.6 10.6L18.6 13.4V16.2L16.2 19.8L13.4 21.2H10.6L7.8 19.8L5.4 16.2V13.4L6.4 10.6Z"
        {...line}
      />
    </Svg>
  );
}

/** Feeding: a bottle of liquid plant food. */
export function FeedIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M10 3H14V6.5H10Z M9.5 6.5H14.5L16.5 9.5V20L15.5 21H8.5L7.5 20V9.5Z M10.5 13.5H13.5 M12 12V15"
        {...line}
      />
    </Svg>
  );
}

/** Repotting: a pot with an arrow up to a bigger one. */
export function RepotIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M4.5 13.5H19.5V15.5H4.5Z M5.75 15.5L7.2 21H16.8L18.25 15.5 M12 10.5V3 M8.5 6.5L12 3L15.5 6.5"
        {...line}
      />
    </Svg>
  );
}

/** A note on a plant, drawn as a page with a corner folded. */
export function NoteIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M5.5 3H18.5V15.5L13.5 21H5.5Z M13.5 21V15.5H18.5 M8.5 8H15.5 M8.5 11.5H15.5"
        {...line}
      />
    </Svg>
  );
}

/** The icon for each kind of care log. */
export const CARE_ICON: Record<
  "water" | "feed" | "repot",
  (props: IconProps) => React.ReactElement
> = {
  water: DropIcon,
  feed: FeedIcon,
  repot: RepotIcon,
};

/** Stepper signs: a plain pair at one weight (Vesper's Minus has a centre knot that reads as a stub at 16px). */
export function StepMinusIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 11.25H20V12.75H4Z" fill="currentColor" />
    </Svg>
  );
}

export function StepPlusIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M4 11.25H11.25V4H12.75V11.25H20V12.75H12.75V20H11.25V12.75H4Z"
        fill="currentColor"
      />
    </Svg>
  );
}
