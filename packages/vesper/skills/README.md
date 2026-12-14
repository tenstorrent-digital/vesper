# Agent skills

Agent skills for building with Vesper. The `@tenstorrent/vesper` package includes them, and the [skills](https://skills.sh) CLI can also install them from this repository. Each folder is one skill, in the format of the [Agent Skills specification](https://agentskills.io/specification).

| Skill | What it does |
| --- | --- |
| [`build-with-vesper`](build-with-vesper/SKILL.md) | Designs, builds and reviews interfaces with Vesper. It covers the setup Vesper leaves to you and the design rules, with a screenshot critique routine and the scripts it uses |

## Install

The skills CLI needs Node.js 22.20 or later.

- **From the installed package:** in a project that depends on `@tenstorrent/vesper`, run `npx skills sync`. It links the skills in your installed version of Vesper, and they update when Vesper does.
- **From this repository:** run `npx skills add tenstorrent-digital/vesper --skill build-with-vesper` from the project you want to use it in. Add `-g` to install it for every project on your machine.

The CLI only looks in a few standard folders of a repository, and `packages/vesper/skills` isn't one of them. [`skills.sh.json`](../../../skills.sh.json) at the repository root adds it.

## Work on a skill

- Check prose with `yarn vale:diff`, and lint, format and types with `yarn quality:agent`, from the repository root.
- Validate a skill's format with the reference validator: `uvx --from skills-ref agentskills validate packages/vesper/skills/build-with-vesper`.
- The example apps in [`apps/examples`](../../../apps/examples) were built with `build-with-vesper`. Look at them after changing a rule.
