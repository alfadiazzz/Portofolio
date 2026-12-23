import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { existsSync } from 'node:fs';
import { MONTH_RE } from './lib/dates';

// Single place that decides where each collection is loaded from.
// With CONTENT_FIXTURES=1 (the `build:fixtures` e2e build) a collection is read from
// tests/fixtures/content/<name> when that folder exists; collections without a fixtures
// folder (projects, tech, expertise, about) fall back to the real src/content/<name>,
// so real content is never duplicated. Fixture folders exist only for the four data-gated
// collections (experience, events, certificates, testimonials), which are empty in the real build.
const contentBase = (name: string) => {
  if (process.env.CONTENT_FIXTURES === '1') {
    const fixtures = `./tests/fixtures/content/${name}`;
    if (existsSync(fixtures)) return fixtures;
  }
  return `./src/content/${name}`;
};
// Entries are shared across locales by `slug`, so the id must come from the file name
// (`<slug>.<locale>`), not from the `slug` data field (glob would otherwise collapse locales).
const loader = (name: string) =>
  glob({
    pattern: '**/*.{md,json}',
    base: contentBase(name),
    generateId: ({ entry }) => entry.replace(/\.(md|json)$/, ''),
  });

const locale = z.enum(['id', 'en']);

const projects = defineCollection({
  loader: loader('projects'),
  schema: z.object({
    slug: z.string(),
    locale,
    title: z.string(),
    kind: z.enum(['data', 'web', 'other']),
    featured: z.boolean(),
    order: z.number(),
    summary: z.string(),
    question: z.string().optional(),
    findings: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
    stack: z.array(z.string()),
    role: z.string(),
    image: z.string(),
    /** Lighter copy of `image` for the project card; `image` stays the case study picture and link preview. */
    card: z.string().optional(),
    links: z.object({
      repo: z.string().optional(),
      live: z.string().optional(),
      notebook: z.string().optional(),
    }),
    group: z.boolean(),
  }),
});

const tech = defineCollection({
  loader: loader('tech'),
  schema: z.object({
    slug: z.string(),
    locale,
    name: z.string(),
    category: z.enum(['data', 'web', 'tools']),
    note: z.string(),
    icon: z.string(),
  }),
});

const expertise = defineCollection({
  loader: loader('expertise'),
  schema: z.object({
    slug: z.string(),
    locale,
    order: z.number(),
    title: z.string(),
    description: z.string(),
    stack: z.array(z.string()),
    projects: z.array(z.string()),
    draft: z.boolean(),
  }),
});

const experience = defineCollection({
  loader: loader('experience'),
  schema: z.object({
    slug: z.string(),
    locale,
    type: z.enum(['education', 'work', 'organization']),
    title: z.string(),
    place: z.string(),
    start: z.string().regex(MONTH_RE),
    end: z.string().regex(MONTH_RE).optional(),
    description: z.string(),
  }),
});

const certificates = defineCollection({
  loader: loader('certificates'),
  schema: z.object({
    slug: z.string(),
    locale,
    title: z.string(),
    issuer: z.string(),
    date: z.string().regex(MONTH_RE),
    category: z.string(),
    image: z.string(),
    /** Full-size scan of the certificate, opened from the card image. */
    full: z.string().optional(),
    /** Featured certificates (data & AI) are listed first. */
    featured: z.boolean().default(false),
    url: z.string().optional(),
  }),
});

const events = defineCollection({
  loader: loader('events'),
  schema: z.object({
    slug: z.string(),
    locale,
    title: z.string(),
    date: z.string().regex(MONTH_RE),
    image: z.string(),
  }),
});

const testimonials = defineCollection({
  loader: loader('testimonials'),
  schema: z.object({
    slug: z.string(),
    locale,
    quote: z.string(),
    name: z.string(),
    role: z.string(),
  }),
});

const about = defineCollection({
  loader: loader('about'),
  schema: z.object({
    slug: z.string(),
    locale,
    heading: z.string(),
    body: z.string(),
    draft: z.boolean(),
  }),
});

export const collections = { projects, tech, expertise, experience, certificates, events, testimonials, about };
