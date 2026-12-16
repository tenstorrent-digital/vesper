import meta from "@docs/meta.yml";

import type { DocsMeta, GroupMeta } from "./types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** validates one group declared in `docs/meta.yml` */
const parseGroupMeta = (group: unknown, index: number): GroupMeta => {
  const error = (message: string) =>
    new Error(`\`docs/meta.yml\` (groups[${index}]): ${message}`);

  if (!isRecord(group)) throw error("expected a group with a `name`");

  const { name, title, order } = group;
  if (typeof name !== "string" || !name)
    throw error("`name` must be a non-empty string");
  if (title !== undefined && typeof title !== "string")
    throw error("`title` must be a string");
  if (order !== undefined && typeof order !== "number")
    throw error("`order` must be a number");

  return { name, title, order };
};

/**
 * gets the metadata declared in `docs/meta.yml`
 *
 * the file is imported (rather than read from disk like frontmatter) so it's
 * part of the module graph, and editing it updates the site in development
 *
 * @throws if the file doesn't match `DocsMeta`
 */
export const getDocsMeta = (): DocsMeta => {
  const groups: unknown = isRecord(meta) ? (meta.groups ?? []) : [];
  if (!Array.isArray(groups))
    throw new Error("`docs/meta.yml`: `groups` must be a list");

  const parsed = groups.map(parseGroupMeta);

  const names = parsed.map(({ name }) => name);
  const duplicate = names.find((name, index) => names.indexOf(name) !== index);
  if (duplicate)
    throw new Error(
      `\`docs/meta.yml\`: group "${duplicate}" is declared twice`,
    );

  return { groups: parsed };
};
