// @ts-check
import { defineConfig } from "astro/config";
import preact from "@astrojs/preact";

// A GitHub Pages *user* site is served from the domain root, so base stays "/".
export default defineConfig({
  site: "https://shivansh9307.github.io",
  base: "/",
  integrations: [preact()],
  build: { inlineStylesheets: "always", assets: "_assets" },
  compressHTML: true,
});
