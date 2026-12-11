import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { defineConfig, type Connect, type Plugin } from "vite";

const root = resolve(import.meta.dirname, "src");

/** every folder in `src` with its own `index.html` is an example, served at `/<folder>/` */
const examples = readdirSync(root, { withFileTypes: true })
  .filter(
    (entry) =>
      entry.isDirectory() && existsSync(join(root, entry.name, "index.html")),
  )
  .map((entry) => entry.name);

/**
 * sends every page request inside an example to that example's `index.html`,
 * so its own router can handle deep links like `/sprout/plants/monty`
 */
function examplePaths(): Plugin {
  const rewrite: Connect.NextHandleFunction = (request, _response, next) => {
    const accepts = request.headers.accept ?? "";
    const name = (request.url ?? "/").split(/[/?#]/)[1] ?? "";
    // checked on each request: a new example works without a restart
    if (
      request.method === "GET" &&
      accepts.includes("text/html") &&
      name !== "" &&
      existsSync(join(root, name, "index.html"))
    ) {
      request.url = `/${name}/index.html`;
    }
    next();
  };
  return {
    name: "example-paths",
    configureServer: (server) => {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(rewrite);
    },
  };
}

export default defineConfig({
  root,
  publicDir: resolve(import.meta.dirname, "public"),
  plugins: [react(), tailwindcss(), examplePaths()],
  build: {
    outDir: resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        home: join(root, "index.html"),
        ...Object.fromEntries(
          examples.map((name) => [name, join(root, name, "index.html")]),
        ),
      },
    },
  },
});
