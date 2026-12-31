// Before publishing:  node tools/stamp.js 2.37.0
// 1. Writes the version of the site into index.html, and after "?v=" of every
//    file a print of its contents. A file that did not change keeps its address,
//    so visitors load only what is new.
// 2. Writes the Russian texts into index.html: search engines read them there.
// 3. Makes the English page, en/index.html, out of index.html. Do not edit it by hand.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { head, byId } = require('./page-texts');

const root = path.join(__dirname, '..'), page = path.join(root, 'index.html'), version = process.argv[2];
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const texts = new Function('window', `${read('js/core/translations.js')};return TRANSLATIONS;`)({});
const algs = new Function('window', `${read('js/algs/algs-i18n.js')};return ALGS_I18N;`)({});

const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const quote = text => escape(text).replace(/"/g, '&quot;');

function replaceOne(html, pattern, make) {
    let found = 0;
    const result = html.replace(pattern, (...parts) => { found++; return make(...parts); });
    if (found !== 1) throw new Error(`${found} places instead of one: ${pattern}`);
    return result;
}

function inLanguage(html, lang) {
    const t = { ...texts.en, ...texts[lang] }, h = head[lang];
    // The head
    html = replaceOne(html, /<html [^>]*>/, () => `<html lang="${lang}" data-page="${lang}">`);
    html = replaceOne(html, /<title>[^<]*<\/title>/, () => `<title>${escape(t.pageTitle)}</title>`);
    const meta = (name, value) => {
        html = replaceOne(html, new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*`), (_, start) => start + quote(value));
    };
    meta('description', h.description);
    meta('keywords', h.keywords);
    for (const site of ['og', 'twitter']) {
        meta(`${site}:title`, h.ogTitle);
        meta(`${site}:description`, h.ogDescription);
        meta(`${site}:url`, h.url);
        meta(`${site}:image`, h.image);
    }
    meta('og:locale', h.locale);
    html = replaceOne(html, /(<link rel="canonical" href=")[^"]*/, (_, start) => start + h.url);
    const about = {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Next Cube Pro',
        url: h.url,
        inLanguage: lang,
        applicationCategory: 'SportsApplication',
        operatingSystem: 'All',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        image: h.image,
        description: h.description,
        featureList: h.features
    };
    html = replaceOne(html, /(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/,
        (_, start, end) => `${start}\n${JSON.stringify(about, null, 2).replace(/^/gm, '    ')}\n    ${end}`);

    // The texts
    const fill = (attribute, dictionary) => {
        html = html.replace(new RegExp(`(<(\\w+)\\b[^>]*\\s${attribute}="([^"]+)"[^>]*>)([^<]*)(</\\2>)`, 'g'),
            (all, start, tag, key, old, end) => dictionary[key] === undefined ? all : start + escape(dictionary[key]) + end);
    };
    fill('data-tr', t);
    fill('data-i18n', algs[lang]);
    html = html.replace(/<[^>]*\sdata-tr-attr="([^"]+)"[^>]*>/g, (tag, pairs) => {
        for (const pair of pairs.split(';')) {
            const [name, key] = pair.split(':'), value = `${name}="${quote(t[key])}"`;
            const old = new RegExp(`\\s${name}="[^"]*"`);
            tag = old.test(tag) ? tag.replace(old, () => ` ${value}`) : tag.replace(/\s*\/?>$/, end => ` ${value}${end.trim()}`);
        }
        return tag;
    });
    for (const [id, pair] of Object.entries(byId)) {
        html = replaceOne(html, new RegExp(`(<(\\w+)\\b[^>]*\\sid="${id}"[^>]*>)[^<]*(</\\2>)`),
            (_, start, tag, end) => start + escape(pair[lang === 'ru' ? 0 : 1]) + end);
    }
    return replaceOne(html, /(<div class="timer-hint">)[^<]*/, (_, start) => start + escape(t.timerHint));
}

const source = fs.readFileSync(page, 'utf8'), crlf = source.includes('\r\n');
const save = (file, html) => fs.writeFileSync(file, crlf ? html.replace(/\n/g, '\r\n') : html);
let html = source.replace(/\r\n/g, '\n');
if (version) {
    if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('The version looks like 2.37.0');
    html = html.replace(/(class="version-display">)[^<]*/, `$1${version}`);
}
let count = 0;
html = html.replace(/((?:src|href|data-file)=")((?:js|css|vendor)\/[^"?]+)\?v=[^"]*"/g, (_, start, file) => {
    // Line endings differ between Windows and GitHub, the contents do not
    const text = fs.readFileSync(path.join(root, file), 'latin1').replace(/\r\n/g, '\n');
    count++;
    return `${start}${file}?v=${crypto.createHash('sha256').update(text, 'latin1').digest('hex').slice(0, 10)}"`;
});
html = inLanguage(html, 'ru');
save(page, html);

// All addresses in the page and in the code are counted from the root of the site
let english = replaceOne(inLanguage(html, 'en'), /<meta charset="UTF-8">/, tag => `${tag}\n    <base href="../">`);
english = replaceOne(english, /<a id="aboutLanguage"[^>]*>[^<]*<\/a>/,
    () => '<a id="aboutLanguage" href="./" hreflang="ru" lang="ru">Русская версия</a>');
fs.mkdirSync(path.join(root, 'en'), { recursive: true });
save(path.join(root, 'en', 'index.html'), english);

const day = new Date().toISOString().slice(0, 10);
const links = ['ru', 'en'].map(lang => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${head[lang].url}"/>\n`).join('')
    + `    <xhtml:link rel="alternate" hreflang="x-default" href="${head.en.url}"/>\n`;
if (version) fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${['ru', 'en'].map(lang => `  <url>\n    <loc>${head[lang].url}</loc>\n    <lastmod>${day}</lastmod>\n${links}  </url>\n`).join('')}</urlset>
`);
console.log(`${count} files, version ${/class="version-display">([^<]*)/.exec(html)[1]}`);
