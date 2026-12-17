import { splitHighlights } from "./utils";

/** text with the parts that matched a query highlighted */
export function HighlightedText({
  text,
  terms,
}: {
  text: string;
  terms: string[];
}) {
  return splitHighlights(text, terms).map(({ text: part, highlight }, index) =>
    highlight ? (
      <mark
        key={index}
        className="bg-vesper-teal-200 rounded-vesper-half text-inherit"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}
