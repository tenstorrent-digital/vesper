/**
 * The path the examples are served at, on the docs site and on their own.
 *
 * Must match the rewrites in `apps/website/next.config.ts`.
 */
export const EXAMPLES_PATH = "/examples";

/** The path an example runs at: `examplePath("sprout")` is `/examples/sprout`. */
export const examplePath = (name: string) => `${EXAMPLES_PATH}/${name}`;
