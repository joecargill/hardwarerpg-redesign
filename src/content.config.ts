import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const playtest = defineCollection({
  loader: glob({
    pattern: ["**/*.md", "!**/wip/**"],
    base: "./rules/playtest",
  }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    order: z.number().optional(),
    wip: z.union([z.boolean(), z.string()]).optional(),
  }),
});

export const collections = { playtest };
