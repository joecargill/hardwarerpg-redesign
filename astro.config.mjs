import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import { unified } from "@astrojs/markdown-remark";
import remarkPlaytestLinks from "./src/lib/remark-playtest-links.mjs";
import rehypeProseEnhancements from "./src/lib/rehype-prose-enhancements.mjs";

export default defineConfig({
  site: "https://hardwarerpg.com",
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
