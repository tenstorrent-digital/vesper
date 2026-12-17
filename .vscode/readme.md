# VS Code

To get LSPs and formatting working with our tooling you'll need to run an install command in the monorepo:

```sh
yarn
```

Then, install the recommended extensions from [`extensions.json`](./extensions.json), including:

| Extension | ID | Used for |
| --- | --- | --- |
| [Oxc](https://marketplace.visualstudio.com/items?itemName=oxc.oxc-vscode) | `oxc.oxc-vscode` | Linting with `oxlint` and formatting with `oxfmt` |
| [TypeScript 7](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview) | `TypeScriptTeam.native-preview` | TypeScript and JavaScript language features, run with [`tsrs`](https://oxc.rs/docs/guide/usage/typechecker.html) |

[`settings.json`](./settings.json) points the TypeScript 7 extension at the `tsrs` binary in `node_modules` (`js/ts.tsdk.path`). If VS Code asks whether to use the workspace's TypeScript version, allow it.
