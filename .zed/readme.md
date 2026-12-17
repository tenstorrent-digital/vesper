# Zed

> [!NOTE]
>
> Sometimes Zed's diagnostic tools require a <kbd>Shift</kbd> + <kbd>Command</kbd> + <kbd>P</kbd> → `editor: restart language server` so they pick up what's in `node_modules/`

Since we use `oxc` tools for linting and formatting, our setup requires a few things to get it to play nicely with Zed.

To get LSPs and formatting working with our tooling you'll need to run an install command in the monorepo:

```sh
yarn
```

Then, install these extensions:

| Extension | ID | Used for |
| --- | --- | --- |
| [Oxc](https://github.com/oxc-project/oxc-zed) | `oxc` | Linting with `oxlint` and formatting with `oxfmt` |
| [TypeScript Language Server](https://github.com/zed-extensions/tsgo) | `tsgo` | TypeScript and JavaScript language features, run with [`tsrs`](https://oxc.rs/docs/guide/usage/typechecker.html) |
