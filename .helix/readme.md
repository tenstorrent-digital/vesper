# Helix

> [!WARNING]
>
> The latest _release_ of Helix `25.07.1` doesn't support LSP "pull diagnostics", which `tsrs` uses to send type errors to the editor. This means that hover, completion, go to definition and rename commands will still work with `tsrs`, but you'll need to run `yarn check-types` to see type errors.
>
> For type errors in editor, you can install Helix by building it from source (`master`): `brew install helix --HEAD`

To get LSPs and formatting working with our tooling you'll need to run an install command in the monorepo:

```sh
# install packages
yarn

# check that `tsrs` and `oxlint` are available and are being used
hx --health typescript
```
