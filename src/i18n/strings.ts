
const id = {
  'nav.work': 'Karya',
  'nav.stack': 'Stack',
  'nav.expertise': 'Keahlian',
  'nav.highlights': 'Sorotan',
  'nav.about': 'Tentang',
  'nav.experience': 'Pengalaman',
  'nav.events': 'Acara',
  'nav.certificates': 'Sertifikat',
  'nav.testimonials': 'Testimoni',
  'nav.contact': 'Kontak',

  'heading.work': 'Studi kasus *pilihan*',
  'heading.stack': 'Tools & *teknologi* yang kupakai',
  'heading.about': 'Membangun *sistem* dengan jelas & hidup',
  'heading.contact': 'Mulai *percakapan*',

  'eyebrow.work': '01 · KARYA PILIHAN',
  'eyebrow.stack': '02 · STACK',
  'eyebrow.expertise': '03 · KEAHLIAN',
  'eyebrow.highlights': '04 · SOROTAN',
  'eyebrow.about': '05 · TENTANG',
  'eyebrow.experience': '06 · PENGALAMAN',
  'eyebrow.events': '07 · ACARA',
  'eyebrow.certificates': '08 · SERTIFIKAT',
  'eyebrow.testimonials': '09 · TESTIMONI',
  'eyebrow.contact': '10 · KONTAK',

  marquee: 'BUILDING THE FUTURE',
  'lang.id': 'ID',
  'lang.en': 'EN',
  'lang.switch': 'Ganti bahasa',
  'intro.skip': 'Lewati',
  'intro.label': 'Animasi pembuka',
  'theme.toggle': 'Ganti tema',
  'cta.sayHi': 'Sapa',
  'project.group': 'Proyek kelompok',
  'nav.menu': 'Menu',
  'nav.close': 'Tutup',
  'nav.primary': 'Navigasi utama',
  'nav.home': 'Beranda',
  'bar.keyboard': 'Navigasi keyboard',
  'bar.keys': '1–9 lompat · T tema · L bahasa',
  'bar.sound': 'Suara ambien',
  'bar.soundOn': 'Suara ambien nyala',
} as const;

export type StringKey = keyof typeof id;
export type Locale = 'id' | 'en';

const en: Record<StringKey, string> = {
  'nav.work': 'Work',
  'nav.stack': 'Stack',
  'nav.expertise': 'Expertise',
  'nav.highlights': 'Highlights',
  'nav.about': 'About',
  'nav.experience': 'Experience',
  'nav.events': 'Events',
  'nav.certificates': 'Certificates',
  'nav.testimonials': 'Testimonials',
  'nav.contact': 'Contact',

  'heading.work': 'Featured *case studies*',
  'heading.stack': 'Tools & *technologies* I build with',
  'heading.about': 'Crafting *systems* with clarity & motion',
  'heading.contact': 'Start a *conversation*',

  'eyebrow.work': '01 · SELECTED WORKS',
  'eyebrow.stack': '02 · STACK',
  'eyebrow.expertise': '03 · EXPERTISE',
  'eyebrow.highlights': '04 · HIGHLIGHTS',
  'eyebrow.about': '05 · ABOUT',
  'eyebrow.experience': '06 · EXPERIENCE',
  'eyebrow.events': '07 · EVENTS',
  'eyebrow.certificates': '08 · CERTIFICATES',
  'eyebrow.testimonials': '09 · TESTIMONIALS',
  'eyebrow.contact': '10 · CONTACT',

  marquee: 'BUILDING THE FUTURE',
  'lang.id': 'ID',
  'lang.en': 'EN',
  'lang.switch': 'Switch language',
  'intro.skip': 'Skip',
  'intro.label': 'Intro animation',
  'theme.toggle': 'Toggle theme',
  'cta.sayHi': 'Say hi',
  'project.group': 'Group project',
  'nav.menu': 'Menu',
  'nav.close': 'Close',
  'nav.primary': 'Primary',
  'nav.home': 'Home',
  'bar.keyboard': 'Keyboard nav',
  'bar.keys': '1–9 jump · T theme · L language',
  'bar.sound': 'Ambient sound',
  'bar.soundOn': 'Ambient sound on',
};

export const strings: { id: Record<StringKey, string>; en: Record<StringKey, string> } = { id, en };

export function t(locale: Locale, key: StringKey): string {
  return strings[locale][key];
}
