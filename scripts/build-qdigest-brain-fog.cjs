// Builds the QDigest brain-fog pages (zh-CN only) from Julius's final markdown in QD-DEV.
//
// Run from the website folder:  node scripts/build-qdigest-brain-fog.cjs
// Reads:  SRC/dayN/full-zh-终稿-*.md (and an optional Lazy final) for each entry in `days`.
// Writes: qdigest/brain-fog/zh-CN/index.html (overview), .../day-N/index.html (articles),
//         and qdigest/index.html (same overview, so /qdigest/ opens the series).
// The text is not edited: <!-- --> comments are stripped and the markdown becomes the
// reader's HTML. Term links [术语](#term-N), the 术语说明 glossary and 参考资料 are kept.
// The script stops with an error on markdown it does not understand.
//
// To add a day (for example day 4): append { n: 4, file: 'day4/full-zh-终稿-YYYY-MM-DD.md',
// date: 'YYYY-MM-DD' } to `days` (add lazy: '...' if a Lazy final exists), run the script,
// add the new day-N URL to sitemap.xml, and check the page in the local preview.
// If reader.css or the reader scripts change, bump V so browsers fetch the new files.
const fs = require('fs'), path = require('path');
const SITE = path.resolve(__dirname, '..');
const SRC = '/Volumes/HE/DEV/QD-DEV/weekly/2026-W45-QD2/days';
const V = 'reader-fonts-2.1.1-s10';
const BASE = '/qdigest/brain-fog/zh-CN/';
const ORIGIN = 'https://shaotinghe.com';

const days = [
  { n: 1, file: 'day1/full-zh-终稿-2026-11-17.md', lazy: 'day1/lazy-zh-终稿-2026-11-17.md', date: '2026-11-17' },
  { n: 2, file: 'day2/full-zh-终稿-2026-12-21.md', date: '2026-12-21' },
  { n: 3, file: 'day3/full-zh-终稿-2026-12-21.md', date: '2026-12-21' },
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cnDate = d => { const [y, m, dd] = d.split('-').map(Number); return `${y} 年 ${m} 月 ${dd} 日`; };

// Inline markdown: term links, bold, italic, bare URLs.
function inline(raw) {
  const terms = [];
  let s = raw.replace(/<a id="term-ref-(\d+)"><\/a>\[([^\]]+)\]\(#term-\1\)/g, (_, n, t) => { terms.push([n, t]); return `\u0000T${terms.length - 1}\u0000`; });
  if (/<[a-z!]/i.test(s)) throw new Error('Unexpected HTML left in: ' + s.slice(0, 80));
  if (/\]\(/.test(s)) throw new Error('Unhandled markdown link in: ' + s.slice(0, 80));
  s = esc(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>');
  s = s.replace(/https?:\/\/[^\s<，。）]+/g, u => `<a href="${u}">${u}</a>`);
  s = s.replace(/\u0000T(\d+)\u0000/g, (_, i) => { const [n, t] = terms[i]; return `<a class="term-link" id="term-ref-${n}" href="#term-${n}">${inline(t)}</a>`; });
  return s;
}

function parse(md) {
  md = md.replace(/<!--[\s\S]*?-->/g, '').replace(/\r/g, '');
  const lines = md.split('\n').map(l => l.replace(/[ \t]+$/, ''));
  const title = lines[0].replace(/^# /, '');
  const body = [], glossary = [], refs = [];
  let part = 'body', g = null;
  for (const line of lines.slice(1)) {
    if (/^## 术语说明/.test(line)) { part = 'glossary'; continue; }
    if (/^## 参考资料/.test(line)) { part = 'refs'; continue; }
    if (!line.trim()) { g = null; continue; }
    if (part === 'body') {
      if (/^## /.test(line)) body.push({ h2: line.slice(3) }); else body.push({ p: line });
    } else if (part === 'glossary') {
      let m;
      if ((m = line.match(/^<a id="term-(\d+)"><\/a>$/))) { g = { id: 'term-' + m[1], dt: null, dd: [] }; glossary.push(g); continue; }
      if ((m = line.match(/^\*\*(.+?)\*\*[：:]\s*(.+)$/))) { glossary.push({ id: null, dt: m[1], dd: [m[2]] }); g = null; continue; }
      if ((m = line.match(/^\*\*(.+)\*\*$/)) && g && !g.dt) { g.dt = m[1]; continue; }
      if (g) { g.dd.push(line); continue; }
      throw new Error('Glossary line not understood: ' + line);
    } else {
      if (!/^- /.test(line)) throw new Error('Reference line not understood: ' + line);
      refs.push(line.slice(2));
    }
  }
  return { title, body, glossary, refs };
}

const head = ({ title, desc, url, readerPage }) => `<!doctype html>
<html lang="zh-CN" data-theme="system" data-reader-page="${readerPage}" data-depth="${readerPage}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:type" content="${readerPage === 'full' ? 'article' : 'website'}"><meta property="og:site_name" content="QDigest"><meta property="og:locale" content="zh_CN"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${ORIGIN}${url}"><meta property="og:image" content="${ORIGIN}/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="何少霆的插画肖像"><meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="${ORIGIN}${url}"><link rel="stylesheet" href="/qdigest/assets/reader.css?v=${V}"><script src="/qdigest/assets/theme.js?v=${V}" defer></script><script src="/qdigest/assets/reader.js?v=${V}" defer></script><script src="/qdigest/assets/preferences-schema.js?v=${V}" defer></script><script src="/qdigest/assets/reader-settings-store.js?v=${V}" defer></script><script src="/qdigest/assets/reading-preferences.js?v=${V}" defer></script></head>
<body><a class="skip" href="#reading">跳至正文</a>`;

const toolbar = depthHtml => `<header class="toolbar"><a class="brand" href="/qdigest/">QDigest</a><nav aria-label="阅读选项"><span id="depth-controls">${depthHtml}</span><span id="size-controls" hidden><button id="size-down" aria-label="减小字号">A−</button><button id="size-up" aria-label="增大字号">A+</button><button id="size-reset">重置</button></span><button id="reading-settings-open" hidden aria-haspopup="dialog" aria-label="阅读设置">阅读设置</button><button id="theme-cycle" hidden aria-label="外观：跟随系统"><span aria-hidden="true">◐</span></button><span id="theme-status" class="sr-only" aria-live="polite"></span></nav></header>`;

const disclaimer = `<p class="muted qd-disclaimer" style="margin:2.5rem 0 1rem;padding-top:1rem;border-top:1px solid var(--line)">仅供学习阅读，不构成医疗建议。关于自己的健康问题，请咨询医生或其他专业人员。</p>`;

const articles = days.map(d => ({ ...d, ...parse(fs.readFileSync(path.join(SRC, d.file), 'utf8')), lazyText: d.lazy ? fs.readFileSync(path.join(SRC, d.lazy), 'utf8').replace(/<!--[\s\S]*?-->/g, '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean) : null }));

function articlePage(a, i) {
  const url = `${BASE}day-${a.n}/`, next = articles[i + 1];
  const back = `${BASE}?depth=lazy&amp;mode=STANDARD#item-day-${a.n}`;
  const depth = a.lazyText
    ? `<a id="depth-quick" class="depth-link" href="${back}">懒人</a><span id="depth-full" class="depth-current" aria-current="page">完整</span>`
    : `<span id="depth-full" class="depth-current" aria-current="page">完整</span>`;
  let pn = 0;
  const body = a.body.map(b => b.h2
    ? `<h2 class="article-section">${inline(b.h2)}</h2>`
    : `<p id="p${++pn}" data-reading-anchor="p${pn}" class="narrative">${inline(b.p)}</p>`).join('');
  const gl = a.glossary.length ? `<section class="glossary" aria-label="术语说明"><h2>术语说明</h2><dl>${a.glossary.map(g => `<dt${g.id ? ` id="${g.id}"` : ''}>${inline(g.dt)}</dt><dd>${g.dd.map(p => `<p>${inline(p)}</p>`).join('')}${g.id && a.body.some(b => b.p && b.p.includes(`#${g.id})`)) ? `<a href="#${g.id.replace('term-', 'term-ref-')}">返回原文 ↑</a>` : ''}</dd>`).join('')}</dl></section>` : '';
  const refs = `<section class="source" aria-label="参考资料"><h2>参考资料</h2><ul class="reference-list">${a.refs.map(r => `<li>${inline(r)}</li>`).join('')}</ul><p class="muted">定稿时间：${cnDate(a.date)}</p></section>`;
  const nav = `<footer class="article-navigation">${next ? `<a class="next-article full-detail-link" href="${BASE}day-${next.n}/?depth=full&amp;mode=STANDARD"><span>下一篇 · 第 ${next.n} 天</span><strong>${inline(next.title)} →</strong></a>` : ''}<a href="${back}">返回本期</a></footer>`;
  const desc = a.body.find(b => b.p).p.replace(/<[^>]+>|\[|\]\(#term-\d+\)/g, '');
  return head({ title: `${a.title}｜QDigest 脑雾专题 第 ${a.n} 天`, desc: desc.length > 110 ? desc.slice(0, 108) + '…' : desc, url, readerPage: 'full' })
    + toolbar(depth)
    + `<main id="reading" class="reading"><article><p class="edition-context"><a href="${back}">返回本期</a> · 脑雾专题 · 第 ${a.n} 天</p><header class="article-answer"><h1 data-reading-anchor="lead">${inline(a.title)}</h1></header><section id="full-reading" data-depth-full aria-label="完整解读">${body}${gl}${refs}</section></article>${nav}${disclaimer}</main></body></html>\n`;
}

function overview(canonical) {
  const items = articles.map(a => `<article id="item-day-${a.n}" class="index-item" tabindex="-1" data-reading-anchor="day-${a.n}"><p class="source-summary">第 ${a.n} 天</p><h3><a class="full-detail-link" href="${BASE}day-${a.n}/?depth=full">${inline(a.title)}</a></h3>${a.lazyText ? a.lazyText.map(p => `<p class="takeaway" data-depth-lazy>${inline(p)}</p>`).join('') : ''}<a class="full-detail-link" data-depth-lazy href="${BASE}day-${a.n}/?depth=full">完整解读 <span aria-hidden="true">→</span></a></article>`).join('');
  return head({ title: 'QDigest 脑雾专题：脑雾是什么、缺觉和感冒怎样让脑子变钝', desc: '每日一粒的脑雾专题，用中文讲清脑雾是什么，以及缺觉和一场感冒为什么会让脑子变钝，每篇都附参考资料。', url: canonical, readerPage: 'lazy' })
    + toolbar(`<span id="depth-quick" class="depth-current" aria-current="page">懒人</span>`)
    + `<main id="reading" class="reading edition-reading"><header class="edition-heading"><p class="eyebrow">QDigest · 脑雾专题</p><h1>每日一粒</h1></header><section class="topic-section">${items}</section>${disclaimer}</main></body></html>\n`;
}

const out = [];
const write = (rel, html) => { const f = path.join(SITE, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); out.push(rel); };
articles.forEach((a, i) => write(`qdigest/brain-fog/zh-CN/day-${a.n}/index.html`, articlePage(a, i)));
write('qdigest/brain-fog/zh-CN/index.html', overview(BASE));
write('qdigest/index.html', overview(BASE));
for (const rel of out) {
  const html = fs.readFileSync(path.join(SITE, rel), 'utf8');
  if (/<!--|\]\(#term|\*\*/.test(html)) throw new Error('Leftover markdown or comment in ' + rel);
}
console.log(out.join('\n'));
for (const a of articles) console.log(`day ${a.n}: ${a.body.filter(b => b.p).length} paragraphs, ${a.body.filter(b => b.h2).length} headings, ${a.glossary.length} terms, ${a.refs.length} references`);
