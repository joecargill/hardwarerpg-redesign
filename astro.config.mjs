import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { unified } from "@astrojs/markdown-remark";
import remarkPlaytestLinks from "./src/lib/remark-playtest-links.mjs";
import rehypeProseEnhancements from "./src/lib/rehype-prose-enhancements.mjs";

export default defineConfig({
  site: "https://hardwarerpg.com",
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith("/404/") && !page.endsWith("/404.html"),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkPlaytestLinks],
      rehypePlugins: [rehypeProseEnhancements],
    }),
  },
});
