import { useId, type ReactNode, type SVGProps } from "react";

import type { Form } from "../lib/species";

/**
 * Plant silhouettes, one per kind of plant. There are no photos in Sprout, so
 * these are each plant's portrait. In Vesper's icon language, they're filled,
 * with square ends and corners cut at 45° instead of rounded. The foliage is in
 * its own group so that a thirsty plant can droop and perk back up.
 */
type Point = [number, number];

const round = (value: number) => Math.round(value * 100) / 100;

function polygon(points: Point[]): string {
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}Z`;
}

/** Leaf templates: base at (0, 0), tip at (0, -1), width 1. */
const TEMPLATES = {
  lance: [
    [0, 0],
    [0.35, -0.16],
    [0.5, -0.42],
    [0.32, -0.78],
    [0, -1],
    [-0.32, -0.78],
    [-0.5, -0.42],
    [-0.35, -0.16],
  ],
  oval: [
    [0, 0],
    [0.38, -0.12],
    [0.5, -0.4],
    [0.42, -0.72],
    [0, -1],
    [-0.42, -0.72],
    [-0.5, -0.4],
    [-0.38, -0.12],
  ],
  obovate: [
    [0, 0],
    [0.26, -0.22],
    [0.5, -0.6],
    [0.5, -0.84],
    [0.32, -1],
    [-0.32, -1],
    [-0.5, -0.84],
    [-0.5, -0.6],
    [-0.26, -0.22],
  ],
  heart: [
    [0, -0.18],
    [0.3, 0],
    [0.5, -0.22],
    [0.5, -0.5],
    [0.24, -0.8],
    [0, -1],
    [-0.24, -0.8],
    [-0.5, -0.5],
    [-0.5, -0.22],
    [-0.3, 0],
  ],
  spike: [
    [-0.5, 0],
    [0.5, 0],
    [0.3, -0.72],
    [0, -1],
    [-0.3, -0.72],
  ],
  blade: [
    [-0.5, 0],
    [0.5, 0],
    [0.44, -0.84],
    [0, -1],
    [-0.44, -0.84],
  ],
} satisfies Record<string, Point[]>;

/** Place a template at `base`, `length` long and `width` wide, turned `angle`° clockwise from straight up. */
function leaf(
  template: keyof typeof TEMPLATES,
  base: Point,
  length: number,
  width: number,
  angle: number,
): string {
  const turn = (angle * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return polygon(
    (TEMPLATES[template] as Point[]).map(([u, v]) => {
      const x = u * width;
      const y = v * length;
      return [base[0] + x * cos - y * sin, base[1] + x * sin + y * cos];
    }),
  );
}

/** The point `distance` along a direction `angle`° clockwise from up. */
function toward(from: Point, angle: number, distance: number): Point {
  const turn = (angle * Math.PI) / 180;
  return [
    from[0] + Math.sin(turn) * distance,
    from[1] - Math.cos(turn) * distance,
  ];
}

function octagon([cx, cy]: Point, radius: number): string {
  return polygon(
    Array.from({ length: 8 }, (_, index) => {
      const turn = ((22.5 + index * 45) * Math.PI) / 180;
      return [cx + Math.cos(turn) * radius, cy + Math.sin(turn) * radius];
    }),
  );
}

function quadratic(from: Point, control: Point, to: Point): string {
  return `M${from.map(round).join(" ")}Q${control.map(round).join(" ")} ${to.map(round).join(" ")}`;
}

/** Points and directions along a quadratic curve, for fronds and trailing stems. */
function along(
  from: Point,
  control: Point,
  to: Point,
  t: number,
): { at: Point; tangent: Point } {
  const a = 1 - t;
  const at: Point = [
    a * a * from[0] + 2 * a * t * control[0] + t * t * to[0],
    a * a * from[1] + 2 * a * t * control[1] + t * t * to[1],
  ];
  const dx = 2 * a * (control[0] - from[0]) + 2 * t * (to[0] - control[0]);
  const dy = 2 * a * (control[1] - from[1]) + 2 * t * (to[1] - control[1]);
  const size = Math.hypot(dx, dy) || 1;
  return { at, tangent: [dx / size, dy / size] };
}

const line = (from: Point, to: Point) =>
  `M${from.map(round).join(" ")}L${to.map(round).join(" ")}`;

const stroke = (width: number) =>
  ({
    fill: "none",
    stroke: "currentColor",
    strokeWidth: width,
    strokeLinecap: "square",
    strokeLinejoin: "miter",
  }) as const;

// the foliage of each kind

function Foliage({ form, mask }: { form: Form; mask: string }): ReactNode {
  switch (form) {
    case "split": {
      // a monstera leaf with its slits
      const blade: Point[] = [
        [16.5, 14],
        [14, 16.4],
        [9.4, 16.4],
        [6.2, 13.2],
        [6.2, 7.6],
        [9.8, 4],
        [16.2, 2.4],
        [23.2, 4],
        [26.8, 7.6],
        [26.8, 12.8],
        [23.6, 16.4],
        [19, 16.4],
      ];
      const slits: [Point, Point][] = [
        [
          [8, 5.4],
          [12.8, 8.2],
        ],
        [
          [5.8, 10.2],
          [12.4, 10.9],
        ],
        [
          [7.6, 15],
          [12.6, 13],
        ],
        [
          [25, 5.4],
          [20.2, 8.2],
        ],
        [
          [27.2, 10.2],
          [20.6, 10.9],
        ],
        [
          [25.4, 15],
          [20.4, 13],
        ],
      ];
      return (
        <>
          <mask id={mask} maskUnits="userSpaceOnUse">
            <rect width="32" height="32" fill="white" />
            {slits.map(([from, to]) => (
              <path
                key={from.join()}
                d={line(from, to)}
                stroke="black"
                strokeWidth="1.3"
              />
            ))}
            <path d={octagon([16.5, 8.2], 0.9)} fill="black" />
          </mask>
          <path d={polygon(blade)} mask={`url(#${mask})`} />
          <path d={line([16.4, 15.4], [16, 21.4])} {...stroke(1.4)} />
        </>
      );
    }
    case "blades": {
      // snake plant: upright blades
      const blades: [number, number, number][] = [
        [10.2, 9.5, -9],
        [13.4, 3.2, -4],
        [16.6, 6, 0],
        [19.8, 2.6, 4],
        [22.9, 10, 9],
      ];
      return (
        <>
          {blades.map(([x, top, angle]) => (
            <path
              key={x}
              d={leaf("blade", [x, 21.6], 21.6 - top, 2.5, angle)}
            />
          ))}
        </>
      );
    }
    case "trailing": {
      // pothos: heart leaves, with vines trailing over the rim
      return (
        <>
          <path
            d={quadratic([10, 21.2], [6, 21.6], [5.6, 30])}
            {...stroke(1)}
          />
          <path
            d={quadratic([22.2, 21.2], [26.6, 21.8], [27, 27.6])}
            {...stroke(1)}
          />
          <path d={leaf("heart", [6.2, 22.6], 4.4, 4.6, 205)} />
          <path d={leaf("heart", [5.4, 27], 3.8, 4, 170)} />
          <path d={leaf("heart", [26.8, 23.6], 4.2, 4.4, 160)} />
          <path d={line([14.6, 15.6], [15.6, 21])} {...stroke(1)} />
          <path d={line([18.6, 14.4], [16.8, 21])} {...stroke(1)} />
          <path d={leaf("heart", [13.4, 16.6], 7, 7.4, -34)} />
          <path d={leaf("heart", [19.6, 15.6], 7.4, 7.6, 30)} />
          <path d={leaf("heart", [16.4, 10.6], 7.2, 7, -4)} />
        </>
      );
    }
    case "fiddle": {
      // fiddle-leaf fig: a trunk with big leaves, widest near the tip
      return (
        <>
          <path d={line([16, 21.4], [16, 6])} {...stroke(1.4)} />
          <path d={leaf("obovate", [15.4, 17.2], 7.2, 5.6, -64)} />
          <path d={leaf("obovate", [16.6, 14.2], 7.6, 5.8, 60)} />
          <path d={leaf("obovate", [15.4, 10.8], 7, 5.4, -42)} />
          <path d={leaf("obovate", [16.6, 8], 6.8, 5.2, 38)} />
          <path d={leaf("obovate", [16, 6.4], 5.6, 4.6, 0)} />
        </>
      );
    }
    case "rubber": {
      // rubber plant: glossy pointed ovals on an upright stem, a new leaf furled at the top
      return (
        <>
          <path d={line([16, 21.4], [16, 5])} {...stroke(1.4)} />
          <path d={leaf("oval", [15.4, 18.6], 8, 4.6, -74)} />
          <path d={leaf("oval", [16.6, 15.4], 8.4, 4.8, 70)} />
          <path d={leaf("oval", [15.4, 12], 7.6, 4.4, -52)} />
          <path d={leaf("oval", [16.6, 8.8], 7.2, 4.2, 48)} />
          <path d={leaf("spike", [16, 6], 4.6, 1.8, 6)} />
        </>
      );
    }
    case "coins": {
      // pilea: round leaves on thin stems, each with the dot where its stem meets it
      const coins: [Point, number][] = [
        [[7.6, 13.6], 2.9],
        [[11.2, 7.2], 3.1],
        [[17.4, 4.6], 3.2],
        [[23.8, 7.8], 3],
        [[25.6, 14.6], 2.7],
        [[19.2, 12.2], 2.4],
      ];
      return (
        <>
          <mask id={mask} maskUnits="userSpaceOnUse">
            <rect width="32" height="32" fill="white" />
            {coins.map(([center]) => (
              <path key={center.join()} d={octagon(center, 0.7)} fill="black" />
            ))}
          </mask>
          {coins.map(([center]) => (
            <path
              key={center.join()}
              d={line([16, 21], center)}
              {...stroke(0.9)}
            />
          ))}
          <g mask={`url(#${mask})`}>
            {coins.map(([center, radius]) => (
              <path key={center.join()} d={octagon(center, radius)} />
            ))}
          </g>
        </>
      );
    }
    case "oval": {
      // calathea: broad round leaves on their own stems, striped from the midrib out
      const leaves: [Point, number, number, number][] = [
        [[16, 12.6], 10.2, 8.4, 0],
        [[12.6, 17.4], 8.2, 7, -62],
        [[19.4, 17.4], 8.2, 7, 62],
      ];
      return (
        <>
          <mask id={mask} maskUnits="userSpaceOnUse">
            <rect width="32" height="32" fill="white" />
            {leaves.flatMap(([base, length, width, angle]) => [
              <path
                key={`${base.join()}-rib`}
                d={line(
                  toward(base, angle, length * 0.12),
                  toward(base, angle, length * 0.86),
                )}
                stroke="black"
                strokeWidth="0.7"
              />,
              ...[0.3, 0.5, 0.7].flatMap((t) =>
                [-1, 1].map((side) => {
                  const start = toward(base, angle, length * t);
                  return (
                    <path
                      key={`${base.join()}-${t}-${side}`}
                      d={line(
                        toward(start, angle + side * 90, 0.9),
                        toward(
                          toward(start, angle + side * 90, 0.9),
                          angle + side * 58,
                          width * 0.34,
                        ),
                      )}
                      stroke="black"
                      strokeWidth="0.75"
                    />
                  );
                }),
              ),
            ])}
          </mask>
          <path
            d={
              line([16, 21.4], [16, 12.6]) +
              line([16, 21.4], [12.6, 17.4]) +
              line([16, 21.4], [19.4, 17.4])
            }
            {...stroke(1)}
          />
          <g mask={`url(#${mask})`}>
            {leaves.map(([base, length, width, angle]) => (
              <path
                key={base.join()}
                d={leaf("oval", base, length, width, angle)}
              />
            ))}
          </g>
        </>
      );
    }
    case "fern": {
      // boston fern: arching fronds of small leaflets
      const fronds: [Point, Point][] = [
        [
          [9, 6],
          [4, 9.5],
        ],
        [
          [14, 2],
          [12, 2.4],
        ],
        [
          [19, 2.4],
          [21.4, 3.2],
        ],
        [
          [24, 6.4],
          [28, 10],
        ],
        [
          [7, 14],
          [3.2, 19.6],
        ],
        [
          [25.4, 14],
          [29, 19.4],
        ],
      ];
      return (
        <>
          {fronds.map(([control, tip]) => {
            const base: Point = [16, 21];
            const leaflets = [];
            for (let t = 0.3; t <= 0.94; t += 0.09) {
              const { at, tangent } = along(base, control, tip, t);
              const length = 2.6 * (1.05 - t);
              const normal: Point = [-tangent[1], tangent[0]];
              for (const side of [1, -1]) {
                const direction: Point = [
                  side * normal[0] + 0.55 * tangent[0],
                  side * normal[1] + 0.55 * tangent[1],
                ];
                const size = Math.hypot(...direction);
                leaflets.push(
                  line(at, [
                    at[0] + (direction[0] / size) * length,
                    at[1] + (direction[1] / size) * length,
                  ]),
                );
              }
            }
            return (
              <g key={tip.join()}>
                <path d={quadratic(base, control, tip)} {...stroke(1)} />
                <path d={leaflets.join("")} {...stroke(1.1)} />
              </g>
            );
          })}
        </>
      );
    }
    case "cactus": {
      // a column cactus with two arms
      return (
        <>
          <mask id={mask} maskUnits="userSpaceOnUse">
            <rect width="32" height="32" fill="white" />
            <path
              d={line([16, 6.4], [16, 19.6])}
              stroke="black"
              strokeWidth="0.7"
            />
            <path
              d={line([9.8, 10], [9.8, 14.4])}
              stroke="black"
              strokeWidth="0.6"
            />
            <path
              d={line([22.2, 8.6], [22.2, 11.6])}
              stroke="black"
              strokeWidth="0.6"
            />
          </mask>
          <g mask={`url(#${mask})`}>
            <path
              d={polygon([
                [13.4, 21.4],
                [13.4, 4.8],
                [14.9, 3.2],
                [17.1, 3.2],
                [18.6, 4.8],
                [18.6, 21.4],
              ])}
            />
            <path
              d={polygon([
                [13.6, 17.4],
                [9.4, 17.4],
                [7.8, 15.8],
                [7.8, 9.2],
                [9, 8],
                [10.6, 8],
                [11.8, 9.2],
                [11.8, 14.2],
                [13.6, 14.2],
              ])}
            />
            <path
              d={polygon([
                [18.4, 13.8],
                [22.6, 13.8],
                [24.2, 12.2],
                [24.2, 7.8],
                [23, 6.6],
                [21.4, 6.6],
                [20.2, 7.8],
                [20.2, 10.6],
                [18.4, 10.6],
              ])}
            />
          </g>
        </>
      );
    }
    case "rosette": {
      // aloe: thick pointed leaves that spread from the base
      const spikes: [number, number][] = [
        [-68, 9.6],
        [-44, 13],
        [-20, 15.6],
        [4, 17],
        [27, 15],
        [50, 12.4],
        [72, 9.4],
      ];
      return (
        <>
          {spikes.map(([angle, length]) => (
            <path
              key={angle}
              d={leaf(
                "spike",
                toward([16, 21.4], angle, 1),
                length,
                3.4,
                angle,
              )}
            />
          ))}
        </>
      );
    }
    case "zz": {
      // zz plant: upright stems lined with small glossy leaflets
      const stems: [number, number][] = [
        [-24, 15],
        [0, 18],
        [22, 14.4],
      ];
      return (
        <>
          {stems.map(([angle, length]) => {
            const base: Point = [16, 21.2];
            const tip = toward(base, angle, length);
            const leaflets = [];
            for (let t = 0.32; t < 0.95; t += 0.2) {
              const at = toward(base, angle, length * t);
              leaflets.push(leaf("oval", at, 4.2, 2.2, angle - 52));
              leaflets.push(leaf("oval", at, 4.2, 2.2, angle + 52));
            }
            leaflets.push(
              leaf("oval", toward(tip, angle, -1), 3.6, 2.2, angle),
            );
            return (
              <g key={angle}>
                <path d={line(base, tip)} {...stroke(1)} />
                <path d={leaflets.join("")} />
              </g>
            );
          })}
        </>
      );
    }
    case "lily": {
      // peace lily: long arching leaves and one white sail of a flower
      return (
        <>
          <mask id={mask} maskUnits="userSpaceOnUse">
            <rect width="32" height="32" fill="white" />
            <path d={leaf("lance", [20.4, 10.2], 6.6, 3, 22)} fill="black" />
          </mask>
          <path d={leaf("lance", [15, 21.2], 12, 4.2, -58)} />
          <path d={leaf("lance", [15.6, 21.2], 14.4, 4.4, -22)} />
          <path d={leaf("lance", [16.8, 21.2], 12.6, 4.2, 62)} />
          <path d={line([16.4, 21], [19.4, 10.4])} {...stroke(1)} />
          <path
            d={leaf("lance", [19.8, 11.6], 9.6, 5, 22)}
            mask={`url(#${mask})`}
          />
          <path d={line([20.2, 10.4], [21.4, 6.4])} {...stroke(1.4)} />
        </>
      );
    }
    case "orchid": {
      // moth orchid: flat leaves at the base, an arching spike of flowers
      const flowers: [Point, number][] = [
        [[17.2, 6.4], 2.6],
        [[21.6, 5.2], 2.5],
        [[25.6, 7.4], 2.2],
      ];
      return (
        <>
          <mask id={mask} maskUnits="userSpaceOnUse">
            <rect width="32" height="32" fill="white" />
            {flowers.map(([center]) => (
              <path
                key={center.join()}
                d={octagon(center, 0.75)}
                fill="black"
              />
            ))}
          </mask>
          <path d={leaf("oval", [15.4, 21], 10.2, 4.2, -78)} />
          <path d={leaf("oval", [16.8, 21], 10.6, 4.4, 76)} />
          <path d={leaf("oval", [16, 20.6], 7.4, 3.6, -36)} />
          <path
            d={quadratic([15.6, 19.6], [12.4, 5.6], [27.4, 9.6])}
            {...stroke(0.9)}
          />
          <g mask={`url(#${mask})`}>
            {flowers.map(([center, radius]) => (
              <path
                key={center.join()}
                d={`${leaf("oval", center, radius, radius * 1.1, 0)}${leaf("oval", center, radius, radius * 1.1, 72)}${leaf("oval", center, radius, radius * 1.1, 144)}${leaf("oval", center, radius, radius * 1.1, 216)}${leaf("oval", center, radius, radius * 1.1, 288)}`}
              />
            ))}
          </g>
        </>
      );
    }
    case "pearls": {
      // string of pearls: a mound, with stems hanging over the rim
      const mound: Point[] = [
        [11.6, 19.8],
        [14, 18.2],
        [16.6, 17.6],
        [19.2, 18.4],
        [21.2, 19.8],
        [13, 16],
        [15.8, 15.2],
        [18.6, 15.8],
        [17.2, 13],
      ];
      const strands: [Point, Point, Point][] = [
        [
          [10.4, 20.4],
          [6.4, 20],
          [5, 30.4],
        ],
        [
          [11.8, 20.8],
          [8.6, 23],
          [8, 27.6],
        ],
        [
          [21.6, 20.6],
          [26.4, 20.4],
          [27.2, 29.4],
        ],
      ];
      return (
        <>
          {strands.map(([from, control, to]) => {
            const pearls = [];
            for (let t = 0.2; t <= 1.001; t += 0.2) {
              pearls.push(octagon(along(from, control, to, t).at, 1.05));
            }
            return (
              <g key={to.join()}>
                <path d={quadratic(from, control, to)} {...stroke(0.6)} />
                <path d={pearls.join("")} />
              </g>
            );
          })}
          <path d={mound.map((point) => octagon(point, 1.35)).join("")} />
        </>
      );
    }
    case "grass": {
      // spider plant: arching leaves, and a baby plant on a runner
      const blades: [Point, Point][] = [
        [
          [11, 6],
          [4.4, 13.6],
        ],
        [
          [13, 3],
          [9.6, 5.4],
        ],
        [
          [17, 2],
          [19.8, 4.6],
        ],
        [
          [21.6, 5.4],
          [27.6, 11.6],
        ],
        [
          [9, 13.4],
          [3.4, 19.4],
        ],
        [
          [15, 7],
          [14.4, 3],
        ],
      ];
      return (
        <>
          {blades.map(([control, tip]) => (
            <path
              key={tip.join()}
              d={quadratic([16, 21], control, tip)}
              {...stroke(1.4)}
            />
          ))}
          <path
            d={quadratic([18, 17.8], [27.4, 13.6], [26.4, 26.6])}
            {...stroke(0.8)}
          />
          <path
            d={quadratic([26.4, 26.6], [24.4, 24.4], [23.2, 25.6])}
            {...stroke(1.1)}
          />
          <path
            d={quadratic([26.4, 26.6], [25.8, 23.4], [26.6, 22.6])}
            {...stroke(1.1)}
          />
          <path
            d={quadratic([26.4, 26.6], [28.4, 24.6], [29.4, 25.8])}
            {...stroke(1.1)}
          />
        </>
      );
    }
    default: {
      // herb (basil): a rounded bush of cupped leaves
      const leaves: [Point, number, number][] = [
        [[15.4, 19.4], 7, -86],
        [[16.6, 19.4], 7, 86],
        [[15.4, 15.2], 7, -58],
        [[16.6, 15.2], 7, 58],
        [[15.6, 11.4], 5.8, -28],
        [[16.4, 11.4], 5.8, 28],
        [[16, 10.2], 5, 0],
      ];
      return (
        <>
          <path d={line([16, 21.4], [16, 10])} {...stroke(1.2)} />
          {leaves.map(([base, length, angle]) => (
            <path
              key={`${base.join()}-${angle}`}
              d={leaf("oval", base, length, length * 0.66, angle)}
            />
          ))}
        </>
      );
    }
  }
}

export type Pose = "upright" | "due" | "late";

const POT_BODY = "M9.2 24H22.8L21.1 30H10.9Z";

/**
 * A plant's silhouette in its pot. The pot is the water gauge: it fills from
 * the bottom with the water left in the soil, and a late plant's pot is empty
 * and hatched. A thirsty plant droops (more when late), and when it's watered
 * the soil rises first, then the plant straightens.
 */
export function PlantGlyph({
  form,
  pose = "upright",
  water,
  size = 40,
  className,
  ...props
}: {
  form: Form;
  pose?: Pose;
  /** water left in the soil, 0 to 1; leave it out for a plain pot */
  water?: number;
  size?: number;
} & Omit<SVGProps<SVGSVGElement>, "children">) {
  const id = `g${useId().replace(/:/g, "")}`;
  const level = water === undefined ? 0 : Math.max(0, Math.min(1, water));
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      data-pose={pose}
      className={className}
      style={{ fill: "currentColor", overflow: "visible", flexShrink: 0 }}
      {...props}
    >
      <g className="sprout-foliage">
        <Foliage form={form} mask={`${id}m`} />
      </g>
      <g style={{ opacity: 0.42 }}>
        <path d="M8 21.2H24V23.3H8Z" />
        <path d={POT_BODY} />
      </g>
      {water !== undefined && (
        <>
          <defs>
            <clipPath id={`${id}c`}>
              <path d={POT_BODY} />
            </clipPath>
            <pattern
              id={`${id}h`}
              width="2.4"
              height="2.4"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect
                width="0.9"
                height="2.4"
                style={{ fill: "var(--vesper-color-background-warning-base)" }}
              />
            </pattern>
          </defs>
          <g clipPath={`url(#${id}c)`}>
            {pose === "late" && (
              <rect
                x="8"
                y="24"
                width="16"
                height="6"
                style={{ fill: `url(#${id}h)` }}
              />
            )}
            <rect
              className="sprout-soil"
              x="8"
              y="24"
              width="16"
              height="6"
              style={{
                fill: "var(--sprout-water-fill)",
                transform: `scaleY(${level})`,
              }}
            />
            <rect
              className="sprout-waterline"
              x="8"
              y="24"
              width="16"
              height="0.9"
              style={{
                fill: "var(--sprout-water)",
                transform: `translateY(${((1 - level) * 6).toFixed(2)}px)`,
                opacity: level > 0 ? 1 : 0,
              }}
            />
          </g>
        </>
      )}
    </svg>
  );
}
