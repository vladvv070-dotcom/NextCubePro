// Before publishing:  node tools/stamp.js 2.37.0
// 1. Writes the version of the site into index.html, and after "?v=" of every
//    file a print of its contents. A file that did not change keeps its address,
//    so visitors load only what is new.
// 2. Writes the Russian texts into index.html: search engines read them there.
// 3. Makes all other pages out of index.html: the English one and every section of
//    page-texts.js in both languages. Do not edit them by hand.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { site, locales, sections, byId } = require('./page-texts');

const root = path.join(__dirname, '..'), page = path.join(root, 'index.html'), version = process.argv[2];
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const texts = new Function('window', `${read('js/core/translations.js')};return TRANSLATIONS;`)({});
const algs = new Function('window', `${read('js/algs/algs-i18n.js')};return ALGS_I18N;`)({});
const sets = new Function('window', `${read('js/algs/algs-database.js')};return { OLL, PLL };`)({});

const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const quote = text => escape(text).replace(/"/g, '&quot;');

function replaceOne(html, pattern, make) {
    let found = 0;
    const result = html.replace(pattern, (...parts) => { found++; return make(...parts); });
    if (found !== 1) throw new Error(`${found} places instead of one: ${pattern}`);
    return result;
}

// The list of algorithms for an article; its pictures are drawn when it is opened (js/algs/algs-tables.js)
function table(name, lang) {
    const number = ({ id }) => Number(id.slice(3)) || 0;
    const rows = [...sets[name]].sort((a, b) => number(a) - number(b)).map(entry =>
        `    <div class="alg-row" data-case="${entry.id}"><i></i><b>${number(entry) ? `OLL ${number(entry)}` : escape(entry.name)}</b><code>${escape(entry.alg)}</code></div>`);
    const title = { ru: `Показать все ${name}`, en: `Show every ${name}` }[lang];
    return `<details class="settings-fold alg-table" data-table="${name}">\n    <summary><span class="settings-card-title">${title}</span><span class="ui-icon icon-caret-down" aria-hidden="true"></span></summary>\n${rows.join('\n')}\n</details>`;
}

const article = (section, lang) => read(`tools/articles/${section}.${lang}.html`).replace(/\r\n/g, '\n').trim()
    .replace(/\{\{(\w+)_COUNT\}\}/g, (_, name) => sets[name].length)
    .replace(/\{\{(\w+)\}\}/g, (_, name) => table(name, lang));

// The same header and footer for every section
function part(name, html, lang) {
    const now = new Date();
    const values = {
        VERSION: /class="version-display">([^<]*)/.exec(html)[1],
        YEAR: now.getFullYear(),
        DAY: now.toISOString().slice(0, 10),
        DATE: now.toLocaleDateString(locales[lang].replace('_', '-'), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/ г\.$/, '')
    };
    return read(`tools/parts/${name}.html`).replace(/\r\n/g, '\n').trim().replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]);
}

function makePage(html, lang, section) {
    const t = { ...texts.en, ...texts[lang] }, own = sections[section], other = lang === 'ru' ? 'en' : 'ru';
    const h = { ...own[lang], url: site + own[lang].address, image: site + own[lang].image, locale: locales[lang] };
    // The head
    html = replaceOne(html, /<html [^>]*>/, () => `<html lang="${lang}" data-page="${lang}" data-section="${section}">`);
    html = replaceOne(html, /<base href="[^"]*">/, () => `<base href="${'../'.repeat(h.address.split('/').length - 1) || './'}">`);
    html = replaceOne(html, /<title>[^<]*<\/title>/, () => `<title>${escape(h.title)}</title>`);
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
    html = replaceOne(html, /(?:    <link rel="alternate"[^>]*>\n)+/, () => alternates(section).map(([code, url]) => `    <link rel="alternate" hreflang="${code}" href="${url}">\n`).join(''));
    const about = section !== 'home' ? {
        '@context': 'https://schema.org',
        '@graph': [{
            '@type': own.type || 'WebPage',
            '@id': h.url,
            url: h.url,
            name: h.heading,
            description: h.description,
            inLanguage: lang,
            dateModified: new Date().toISOString().slice(0, 10),
            primaryImageOfPage: h.image,
            isPartOf: { '@type': 'WebSite', name: 'Next Cube Pro', url: site + sections.home[lang].address }
        }, {
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Next Cube Pro', item: site + sections.home[lang].address },
                { '@type': 'ListItem', position: 2, name: h.name, item: h.url }
            ]
        }]
    } : {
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

    // For the code: where the pages of this language are
    const list = Object.fromEntries(Object.entries(sections).map(([name, page]) => [name, {
        address: page[lang].address, other: page[other].address || './', canonical: site + page[lang].address, title: page[lang].title, description: page[lang].description
    }]));
    html = replaceOne(html, /(<script type="application\/json" id="sitePages">)[^<]*/, (_, start) => start + JSON.stringify(list).replace(/</g, '\\u003c'));

    // The section: one h1, its own article, the others stay empty
    html = html.replace(/<(h1|div) ([^>]*?)(?: role="heading" aria-level="1")? data-heading="(\w+)"([^>]*)>([^<]*)<\/\1>/g, (_, tag, before, name, after, text) => {
        const [open, close] = name === section ? ['h1', 'h1'] : ['div', 'div'];
        const level = name === section ? '' : ' role="heading" aria-level="1"';
        return `<${open} ${before}${level} data-heading="${name}"${after}>${escape(sections[name][lang].heading || text)}</${close}>`;
    });
    html = html.replace(/(<p [^>]*data-lead="(\w+)">)[^<]*/g, (_, start, name) => start + escape(sections[name][lang].lead));
    html = html.replace(/<section class="site-page(?: visible)?" id="(\w+)Page"/g, (_, name) => `<section class="site-page${name === section ? ' visible' : ''}" id="${name}Page"`);
    html = html.replace(/(<article [^>]*data-page-text="(\w+)">)[\s\S]*?(<\/article>)/g, (all, start, name, end) => {
        if (name === 'home') return section === 'home' ? all : start + end;
        return start + (name === section ? `\n${article(name, lang).replace(/^(?=.)/gm, '            ')}\n        ` : '') + end;
    });
    html = html.replace(/(<(header|footer) [^>]*data-part="(\w+)">)[\s\S]*?(<\/\2>)/g, (_, start, tag, name, end) =>
        `${start}\n${part(name, html, lang).replace(/^(?=.)/gm, '            ')}\n        ${end}`);
    html = html.replace(/<a ([^>]*)data-go="(\w+)" href="[^"]*"/g, (_, before, name) => `<a ${before}data-go="${name}" href="${sections[name][lang].address || './'}"`);
    html = html.replace(/<a ([^>]*)data-language href="[^"]*" hreflang="\w+" lang="\w+">[^<]*/g, (_, before) =>
        `<a ${before}data-language href="${own[other].address || './'}" hreflang="${other}" lang="${other}">${before ? { ru: 'Русский', en: 'English' }[other] : { ru: 'Русская версия', en: 'English version' }[other]}`);

    // RU / EN: the language of this page is not a link
    const code = (name, title) => name === lang ? `<b lang="${name}" title="${title}">${name.toUpperCase()}</b>`
        : `<a data-language href="${own[name].address || './'}" hreflang="${name}" lang="${name}" title="${title}">${name.toUpperCase()}</a>`;
    html = replaceOne(html, /(<div [^>]*id="siteLanguage"[^>]*>)[\s\S]*?(<\/div>)/, (_, start, end) => `${start}${code('ru', 'Русский')}<span aria-hidden="true">/</span>${code('en', 'English')}${end}`);

    // The texts
    const fill = (attribute, dictionary) => {
        html = html.replace(new RegExp(`(<(\\w+)\\b[^>]*\\s${attribute}="([^"]+)"[^>]*>)([^<]*)(</\\2>)`, 'g'),
            (all, start, tag, key, old, end) => dictionary[key] === undefined ? all : start + escape(dictionary[key]) + end);
    };
    fill('data-tr', t);
    fill('data-i18n', algs[lang]);
    html = html.replace(/(<[^>]*\sdata-cases="([^"]+)"[^>]*>)[^<]*/g, (_, start, count) => start + escape(algs[lang].cases(count)));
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

// Each page names all its languages; who speaks another one gets the English page
function alternates(section) {
    const url = lang => site + sections[section][lang].address;
    return [['ru', url('ru')], ['en', url('en')], ['x-default', url('en')]];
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
// All addresses in the page and in the code are counted from the root of the site: <base>
const all = Object.keys(sections).flatMap(section => ['ru', 'en'].map(lang => ({ section, lang, address: sections[section][lang].address })));
const worker = read('sw.js');
for (const { section, lang, address } of all) {
    if (address && !worker.includes(`'${address}'`)) throw new Error(`sw.js does not know the page ${address}`);
    const folder = path.join(root, address);
    fs.mkdirSync(folder, { recursive: true });
    // index.html comes first, it is the source of the others
    const made = makePage(html, lang, section);
    if (!address) html = made;
    save(path.join(folder, 'index.html'), made);
}

const day = new Date().toISOString().slice(0, 10);
if (version) fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${all.map(({ section, address }) => `  <url>\n    <loc>${site}${address}</loc>\n    <lastmod>${day}</lastmod>\n${alternates(section)
        .map(([code, url]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${url}"/>\n`).join('')}  </url>\n`).join('')}</urlset>
`);
console.log(`${count} files, ${all.length} pages, version ${/class="version-display">([^<]*)/.exec(html)[1]}`);
