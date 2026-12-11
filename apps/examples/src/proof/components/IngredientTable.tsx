import { Typography } from "@tenstorrent/vesper/typography";

import type { Unit } from "../lib/schedule";

import {
  computeIngredients,
  formatGrams,
  type Formula,
  type IngredientLine,
} from "../lib/formula";

function Group({ title, lines }: { title: string; lines: IngredientLine[] }) {
  return (
    <tbody>
      <tr>
        <th
          scope="rowgroup"
          colSpan={3}
          className="pt-vesper-5 pb-vesper-2 text-left font-normal"
        >
          <Typography as="span" variant="label-xs-mono" className="eyebrow">
            {title}
          </Typography>
        </th>
      </tr>
      {lines.map((l) => (
        <tr key={l.key} className="border-t border-vesper-border-tertiary">
          <th
            scope="row"
            className="py-vesper-2 pr-vesper-3 text-left align-top font-normal"
          >
            <Typography as="span" variant="copy-sm">
              {l.name}
            </Typography>
            {l.note && (
              <Typography
                as="span"
                variant="copy-xs"
                className="block text-vesper-text-tertiary"
              >
                {l.note}
              </Typography>
            )}
          </th>
          <td className="w-vesper-16 py-vesper-2 pr-vesper-3 text-right align-top">
            {l.pct != null && (
              <Typography
                as="span"
                variant="copy-sm"
                className="tabular text-vesper-text-tertiary"
              >
                {l.pct}%
              </Typography>
            )}
          </td>
          <td className="py-vesper-2 text-right align-top whitespace-nowrap">
            <Typography as="span" variant="copy-sm" className="tabular">
              {formatGrams(l.grams)}
            </Typography>
          </td>
        </tr>
      ))}
    </tbody>
  );
}

/** The full scaled recipe, grouped by when each ingredient goes in */
export function IngredientTable({
  formula,
  unit,
  caption = "Ingredients",
}: {
  formula: Formula;
  unit: Unit;
  caption?: string;
}) {
  const ing = computeIngredients(formula, unit);
  return (
    <table className="w-full border-collapse">
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only [&_th]:font-normal">
        <tr>
          <th scope="col">Ingredient</th>
          <th scope="col">Baker’s percentage</th>
          <th scope="col">Weight</th>
        </tr>
      </thead>
      <Group title="Levain build" lines={ing.levainBuild} />
      <Group title="Autolyse" lines={ing.autolyse} />
      <Group title="Mix" lines={ing.mix} />
      <tbody>
        <tr className="border-t border-vesper-border-primary">
          <th scope="row" className="pt-vesper-3 text-left font-normal">
            <Typography as="span" variant="copy-sm-bold">
              Total dough
            </Typography>
          </th>
          <td className="pt-vesper-3 pr-vesper-3 text-right whitespace-nowrap">
            <Typography
              as="span"
              variant="copy-sm"
              className="tabular text-vesper-text-tertiary"
            >
              {formula.loaves}&nbsp;×&nbsp;{formatGrams(formula.loafWeight)}
            </Typography>
          </td>
          <td className="pt-vesper-3 text-right whitespace-nowrap">
            <Typography as="span" variant="copy-sm-bold" className="tabular">
              {formatGrams(ing.totalDough)}
            </Typography>
          </td>
        </tr>
      </tbody>
    </table>
  );
}
