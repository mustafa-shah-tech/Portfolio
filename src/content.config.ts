import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    date: z.coerce.date(),
    category: z.string().trim().min(1),
    tags: z.array(z.string().trim().min(1)).min(1),
    project: z.object({
      label: z.string().trim().min(1),
      path: z.string().regex(/^[a-z0-9/-]+\/(#[a-z0-9-]+)?$/),
    }).optional(),
  }),
});

export const collections = { blog };
