// Before publishing:  node tools/stamp.js 2.37.0
// Writes the version of the site into index.html, and after "?v=" of every
// file a print of its contents. A file that did not change keeps its address,
// so visitors load only what is new.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const root = path.join(__dirname, '..'), page = path.join(root, 'index.html'), version = process.argv[2];
let html = fs.readFileSync(page, 'utf8');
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
fs.writeFileSync(page, html);
console.log(`${count} files, version ${/class="version-display">([^<]*)/.exec(html)[1]}`);
