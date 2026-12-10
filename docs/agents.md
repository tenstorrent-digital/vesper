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

### Install the design skill

The `@tenstorrent/vesper` package also includes an agent skill, `vesper-design`. It gives a coding agent the setup Vesper leaves to you, rules for designing with Vesper's components and tokens, and a routine for reviewing its own screenshots.

In a project that depends on `@tenstorrent/vesper`, link the skill that matches your installed version with the [skills](https://skills.sh) CLI. It updates when you update Vesper:

```sh
npx skills sync
```

To install it without the package, add it from Vesper's repository:

```sh
npx skills add tenstorrent-digital/vesper --skill vesper-design
```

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
