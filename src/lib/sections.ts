import { getCollection } from 'astro:content';
import { byLocale, visibleSections, SECTION_ORDER, type Locale, type SectionId } from './content';

/** Sections that have content for this locale, in page order. `contact` is always present. */
export async function getVisibleSections(locale: Locale): Promise<SectionId[]> {
  const count = async (name: 'projects' | 'tech' | 'expertise' | 'about' | 'experience' | 'events' | 'certificates' | 'testimonials') =>
    byLocale(await getCollection(name), locale).length;
  const [projects, tech, expertise, about, experience, events, certificates, testimonials] =
    await Promise.all([
      count('projects'),
      count('tech'),
      count('expertise'),
      count('about'),
      count('experience'),
      count('events'),
      count('certificates'),
      count('testimonials'),
    ]);
  const counts = Object.fromEntries(SECTION_ORDER.map((s) => [s, 0])) as Record<SectionId, number>;
  Object.assign(counts, {
    work: projects,
    stack: tech,
    expertise,
    highlights: projects,
    about,
    experience,
    events,
    certificates,
    testimonials,
    contact: 1,
  });
  return visibleSections(counts);
}
