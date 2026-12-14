---
title: Usage with Agents
description: Published resources for coding agents working with Vesper
order: 1
---

# Using Vesper with Agents

## For Humans

Vesper's documentation was created to be easily intuited by agents. You can simply point your agent at `vesper.tenstorrent.com` and it should be able to handle the rest:

```
Check out the Vesper docs here: vesper.tenstorrent.com
```

Every page of this documentation is also published as plain Markdown, so agents can access Vesper's documentation directly in agent-friendly format by:

1. Appending `.md` to any documentation route URL
2. Going to `/llms.txt` for an overview of Vesper, its APIs, and other agent resources
3. Going to `/llms-full.txt` for everything in one network call
4. Searching with `/api/search?q=` for the sections that match a query

> [!TIP]
>
> You can also open the Markdown of any page with the **view as markdown** button below its title, and paste it into an agent chat directly.

### Use the design skill

The `@tenstorrent/vesper` package also includes an agent skill, `build-with-vesper`. It gives a coding agent the setup Vesper leaves to you, rules for designing with Vesper's components and tokens, and a routine for reviewing its own screenshots.

#### Install the skill

The [skills](https://skills.sh) CLI installs the skill for your coding agents. It needs Node.js 22.20 or later.

In a project that depends on `@tenstorrent/vesper`, link the skill that matches your installed version. It updates when you update Vesper:

```sh
npx skills sync
```

To install it without the package, add it from Vesper's repository. Add `-g` to install it for every project on your machine:

```sh
npx skills add tenstorrent-digital/vesper --skill build-with-vesper
```

The skill reviews its work with a screenshot script, which needs Playwright and a browser in your app. Add `playwright` as a dev dependency with your package manager, then install Chromium:

```sh
npx playwright install chromium
```

If you already have Chrome, you can point `CHROME_PATH` at its binary instead of installing Chromium.

#### Prompt your agent

Most agents load the skill on their own when you ask them to build or review a UI with Vesper. You can also mention it in your prompt to make sure your agent uses it.

The skill builds what you ask for and nothing more. Tell your agent who the UI is for and what they need to see first. Then say where the data comes from:

```
Use the build-with-vesper skill to build a status page for our on-call engineers.
They check it on a laptop a few times a shift, and need to spot failing nodes
before anything else. Get the data from the client in src/api/cluster.ts.
It needs a node list with filters by state, and a detail view for each node.
```

With the skill, your agent first asks about anything your prompt leaves out. Then it builds the UI and critiques its screenshots in rounds. When it's done, it reports what it built, the assumptions it made, and any features it would suggest adding.

## For Agents

### Start here

Either of these entry points covers the whole documentation set:

- [llms.txt](https://vesper.tenstorrent.com/llms.txt): an index of every page, linking to its Markdown source. Start here and fetch only the pages you need.
- [llms-full.txt](https://vesper.tenstorrent.com/llms-full.txt): the full text of every page, inlined in one response.

### Markdown for any page

Append `.md` to any documentation URL to get the Markdown source of that page. These responses are served as plain text, so an agent can fetch and read them as they are. This works for every page listed in `llms.txt`, including this one.

### Search

To find the sections of the docs that match a query without reading every page, search them with [`/api/search`](https://vesper.tenstorrent.com/api/search?q=toast+duration). It searches the same text as the search on the site, and returns JSON:

```
GET https://vesper.tenstorrent.com/api/search?q=toast+duration&limit=5
```

| Parameter | Description                                               |
| --------- | --------------------------------------------------------- |
| `q`       | What to search for. **Required.**                         |
| `limit`   | How many results to return, from 1 to 50. Defaults to 10. |

The best match comes first. Each result has the section's `title`, its `breadcrumbs`, a short `excerpt` around the match, its `url`, and a `markdown` URL for the whole page it's on, so an agent can fetch the page once it knows which one it needs.
