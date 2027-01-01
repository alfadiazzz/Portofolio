// Membuat CV satu halaman (ID dan EN) dari src/data/cv.json ke public/cv/*.pdf.
// Jalankan `npm run cv` setiap kali isi cv.json berubah, lalu commit PDF-nya.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import matter from 'gray-matter';
import { social } from '../src/config.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cv = JSON.parse(fs.readFileSync(path.join(root, 'src/data/cv.json'), 'utf8'));
const outDir = path.join(root, 'public/cv');
const SITE = 'https://alfadiaz.vercel.app';
const NAME = 'Muhammad Syahrial Alfadiaz';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/r = /g, 'r\u00a0=\u00a0');
const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
const bare = (url) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
const fontFace = (w) => {
  const file = path.join(root, `node_modules/@fontsource/archivo/files/archivo-latin-${w}-normal.woff2`);
  return `@font-face{font-family:Archivo;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(file).toString('base64')})}`;
};
const project = (slug, locale) =>
  matter(fs.readFileSync(path.join(root, `src/content/projects/${slug}.${locale}.md`), 'utf8')).data;
const certificate = (slug, locale) =>
  JSON.parse(fs.readFileSync(path.join(root, `src/content/certificates/${slug}.${locale}.json`), 'utf8'));

function html(locale) {
  const c = cv[locale];
  const s = c.sections;
  const home = locale === 'en' ? `${SITE}/en/` : `${SITE}/`;
  const url = (slug, key) => {
    const href = project(slug, locale).links[key];
    // Cerita gempa ada di situs ini, jadi ikut bahasa CV.
    return locale === 'en' ? href.replace(`${SITE}/gempa/`, `${SITE}/en/gempa/`) : href;
  };
  const section = (title, body) => `<section><h2>${esc(title)}</h2>${body}</section>`;
  const row = (left, right) => `<div class="row"><div>${left}</div><div class="side">${right}</div></div>`;

  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><title>${esc(c.title)}</title><style>
${[400, 600, 700].map(fontFace).join('\n')}
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font:400 9.3pt/1.38 Archivo;color:#1a1a1a;width:210mm;padding:12.5mm 16mm 0;font-variant-ligatures:none}
a{color:#0b5a63;text-decoration:none}
h1{font-size:21pt;font-weight:700;line-height:1.1;letter-spacing:-.01em}
.headline{font-size:10.5pt;margin-top:1mm}
.contact{margin-top:1.4mm;color:#444}
section{margin-top:3.6mm}
h2{font-size:10.5pt;font-weight:700;color:#0b5a63;border-bottom:.3mm solid #b9c9cb;padding-bottom:.6mm;margin-bottom:1.4mm}
h3{font-size:9.6pt;font-weight:600;display:inline}
.stack{color:#555}
.row{display:flex;justify-content:space-between;gap:6mm}
.side{white-space:nowrap;color:#444}
article+article{margin-top:1.7mm}
ul{padding-left:4mm}
b{font-weight:600}
</style></head><body><main>
<header><h1>${NAME}</h1><p class="headline">${esc(c.headline)}</p>
<p class="contact">${[
    esc(c.location),
    link(`mailto:${social.email}`, social.email),
    link(home, bare(SITE)),
    link(social.github, bare(social.github)),
    link(social.linkedin, bare(social.linkedin)),
  ].join(' | ')}</p></header>
${section(s.profile, `<p>${esc(c.profile)}</p>`)}
${section(s.education, row(`<h3>${esc(c.education.title)}</h3>, ${esc(c.education.text)}`, esc(c.education.date)))}
${section(s.skills, c.skills.map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join(''))}
${section(
    s.projects,
    c.projects
      .map(
        (p) =>
          `<article>${row(
            `<h3>${esc(p.title)}</h3> <span class="stack">| ${esc(p.stack)}</span>`,
            p.links.map(([label, key]) => link(url(p.slug, key), label)).join(' | '),
          )}<ul>${p.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></article>`,
      )
      .join(''),
  )}
${section(s.web, `<ul>${c.web.map((w) => `<li><b>${link(url(w.slug, 'repo'), w.title)}:</b> ${esc(w.text)}</li>`).join('')}</ul>`)}
${section(s.experience, row(`<h3>${esc(c.experience.title)}</h3>, ${esc(c.experience.text)}`, esc(c.experience.date)))}
${section(
    s.certificates,
    c.certificates
      .map((x) => {
        const verify = certificate(x.slug, locale).url;
        return row(verify ? link(verify, x.text) : esc(x.text), esc(x.date));
      })
      .join(''),
  )}
</main></body></html>`;
}

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
  for (const locale of ['id', 'en']) {
    const page = await browser.newPage();
    await page.setContent(html(locale));
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({ media: 'print' });
    const mm = await page.evaluate(() => (document.querySelector('main').getBoundingClientRect().bottom * 25.4) / 96);
    console.log(`${cv[locale].file}: isi sampai ${mm.toFixed(0)} mm dari 297 mm`);
    if (mm > 285) throw new Error(`CV ${locale} lebih dari satu halaman; pendekkan isinya di src/data/cv.json`);
    await page.pdf({ path: path.join(outDir, cv[locale].file), preferCSSPageSize: true, tagged: true });
    await page.close();
  }
} finally {
  await browser.close();
}
