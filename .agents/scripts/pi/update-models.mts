/**
 * update `enabledModels` in `.pi/settings.json` to every model pi can use from
 * the `github-copilot` provider (read from `pi --list-models github-copilot`)
 *
 * the list is written out in full because `@tintinweb/pi-subagents` only
 * matches exact `provider/modelId` entries (a `github-copilot/*` glob scopes
 * nothing, so subagents could pick models from any other provider)
 *
 * when `.pi/settings.json` doesn't exist yet, it's created from
 * `DEFAULT_SETTINGS` (with `enabledModels` filled in)
 *
 * usage:
 *
 * ```sh
 * yarn agent:pi:update-models          # write the current list
 * yarn agent:pi:update-models --check  # exit 1 when the list is out of date
 * ```
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { styleText } from "node:util";

/** the provider pi and its subagents are scoped to */
const PROVIDER = "github-copilot";

/** pi's project settings (`.pi/settings.json`, next to this script's folder) */
const SETTINGS_URL = new URL("../../../.pi/settings.json", import.meta.url);

/** the parts of pi's settings this script reads (other keys are kept as-is) */
interface PiSettings {
  defaultProvider?: unknown;
  defaultModel?: unknown;
  enabledModels?: unknown;
  [key: string]: unknown;
}

/** the settings to start from when `.pi/settings.json` doesn't exist yet */
const DEFAULT_SETTINGS: PiSettings = {
  $schema: "https://pi.dev/schemas/settings.schema.json",
  defaultProvider: PROVIDER,
  defaultModel: "claude-opus-5.5",
  enabledModels: [],
};

/** whether a value is a JSON object */
const isObject = (value: unknown): value is PiSettings =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** whether a value is a list of strings */
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/** whether an error is from a command that couldn't be found */
const isNotFound = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

/** the models pi can use from `PROVIDER`, as sorted `provider/model` ids */
const listProviderModels = () => {
  let output: string;
  try {
    // warnings (eg. about the current `enabledModels`) go straight to stderr
    output = execFileSync("pi", ["--list-models", PROVIDER], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    });
  } catch (error) {
    if (isNotFound(error)) {
      throw new Error("pi isn't installed, see `.pi/readme.md`", {
        cause: error,
      });
    }
    throw error;
  }

  const lines = output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const header = lines.findIndex((line) => /^provider\s+model\b/.test(line));
  if (header === -1) {
    throw new Error(`unexpected \`pi --list-models\` output:\n${output}`);
  }

  // the search is fuzzy, so only keep rows for exactly this provider
  const models = lines.slice(header + 1).flatMap((line) => {
    const [provider, model] = line.split(/\s+/);
    return provider === PROVIDER && model ? [`${provider}/${model}`] : [];
  });

  return [...new Set(models)].toSorted();
};

/** read pi's project settings */
const readSettings = () => {
  const settings: unknown = JSON.parse(readFileSync(SETTINGS_URL, "utf8"));
  if (!isObject(settings)) {
    throw new Error("`.pi/settings.json` isn't a JSON object");
  }
  return settings;
};

/**
 * describe added and removed models as `Removed:`/`Added:` sections (in that
 * order), each with one colored `- model` line per model; a section is left
 * out when it's empty, and the headers themselves aren't colored
 */
const describeChanges = (added: string[], removed: string[]) => {
  const sections: string[] = [];
  if (added.length > 0) {
    sections.push(
      [
        "Added:",
        ...added.map((model) => styleText("green", `- ${model}`)),
      ].join("\n"),
    );
  }
  if (removed.length > 0) {
    sections.push(
      [
        "Removed:",
        ...removed.map((model) => styleText("red", `- ${model}`)),
      ].join("\n"),
    );
  }
  return sections.join("\n\n") + "\n";
};

const main = () => {
  const isCheck = process.argv.includes("--check");
  const isNew = !existsSync(SETTINGS_URL);

  if (isNew && isCheck) {
    console.error(
      [
        "Pi settings `.pi/settings.json` don't exist",
        "To create them with scoped models, run:",
        "yarn agent:pi:update-models",
      ].join("\n\n") + "\n",
    );
    process.exitCode = 1;
    return;
  }

  const models = listProviderModels();
  if (models.length === 0) {
    // never write an empty list, which would remove the scope entirely
    throw new Error(
      `No ${PROVIDER} models found: sign in to GitHub Copilot in pi (\`/login\`), then try again`,
    );
  }

  const settings = isNew ? DEFAULT_SETTINGS : readSettings();
  const current = isStringList(settings.enabledModels)
    ? settings.enabledModels
    : [];
  const added = models.filter((model) => !current.includes(model));
  const removed = current.filter((model) => !models.includes(model));

  // the default model isn't updated automatically, since it's a team choice
  if (
    settings.defaultProvider === PROVIDER &&
    typeof settings.defaultModel === "string" &&
    !models.includes(`${PROVIDER}/${settings.defaultModel}`)
  ) {
    console.warn(
      `Warning: \`defaultModel\` (${settings.defaultModel}) is no longer available, update it by hand`,
    );
  }

  if (added.length === 0 && removed.length === 0) {
    console.log(
      `Scoped models \`enabledModels\` in Pi are up to date (${models.length} ${PROVIDER} models)`,
    );
    return;
  }

  if (isCheck) {
    console.error(
      [
        "Scoped models `enabledModels` in Pi are out of date",
        describeChanges(added, removed),
        "To update scoped models in Pi, run:",
        "yarn agent:pi:update-models",
      ].join("\n\n") + "\n",
    );
    process.exitCode = 1;
    return;
  }

  // keep every other setting (and the key order) as it is
  const updated = { ...settings, enabledModels: models };
  mkdirSync(new URL(".", SETTINGS_URL), { recursive: true });
  writeFileSync(SETTINGS_URL, `${JSON.stringify(updated, null, 2)}\n`);
  console.log(
    [
      isNew
        ? "Pi settings `.pi/settings.json` have been created with scoped models `enabledModels`"
        : "Scoped models `enabledModels` in Pi have been updated",
      describeChanges(added, removed),
    ].join("\n\n"),
  );
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
