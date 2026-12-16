// type definitions for YAML files, which are imported with `yaml-loader`
// (see `turbopack.rules` in `next.config.ts`)
//
// the contents of a YAML file aren't known until it's parsed, so they have to
// be validated before they're used (see `src/lib/filesystem/docs/meta.ts`)

declare module "*.yaml" {
  const content: unknown;
  export default content;
}

declare module "*.yml" {
  const content: unknown;
  export default content;
}
