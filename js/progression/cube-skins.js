/* ============================================================
   Next Cube Pro -- skins of the 3D cube: the catalogue, how they are
   painted, and their previews in the shop
   A tile is one whole side of a small cube, 0..1 in both directions:
     tile(g, color, kind)                   painted once and kept
     over(g, color, place, time, at, tilt)  on top of it, in every picture
   `edge` is the plastic between the tiles, `flat` says how much the light
   of the room matters (1 by default), `clear`: the far sides are seen through.
   The cube itself is drawn by js/bluetooth/live-cube.js.
   ============================================================ */

const CubeSkins = (() => {
    const WHITE = '#ffffff', TILE = 160, SHEET = 256;

    // ── Colours ──

    const rgb = color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16));
    const mix = (a, b, part) => {
        const to = rgb(b);
        return `#${rgb(a).map((value, i) => Math.round(value + (to[i] - value) * part).toString(16).padStart(2, '0')).join('')}`;
    };
    const light = (color, part) => mix(color, WHITE, part);
    const dark = (color, part) => mix(color, '#000000', part);
    const alpha = (color, part) => `rgba(${rgb(color).join()},${part})`;

    // ── Chance that is the same every time ──

    const dice = seed => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
    let grid = null;
    function noise(x, y, depth = 4) {
        grid ||= Float32Array.from({ length: 65536 }, dice(77));
        const at = (i, j) => grid[((j & 255) << 8) | (i & 255)];
        let sum = 0, weight = 0.5;
        for (let k = 0; k < depth; k++, weight /= 2, x = x * 2 + 17, y = y * 2 + 31) {
            const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
            const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
            sum += weight * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v);
        }
        return sum / (1 - 0.5 ** depth);
    }

    // ── Pictures that are kept ──

    const kept = new Map(); // "skin|what": picture
    const keep = (key, make) => {
        if (!kept.has(key)) kept.set(key, make());
        return kept.get(key);
    };
    // The shop is closed: only what the cube wears stays in the memory
    const forget = worn => { for (const key of kept.keys()) if (!worn || !key.startsWith(`${worn.id}|`)) kept.delete(key); };

    function sheet(side, paint) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = side;
        paint(canvas.getContext('2d'));
        return canvas;
    }
    const pixels = (side, color) => sheet(side, g => {
        const picture = g.createImageData(side, side);
        for (let i = 0; i < side * side; i++) {
            const [r, green, b, a = 255] = color(i % side / side, Math.floor(i / side) / side, i);
            picture.data.set([r, green, b, a], i * 4);
        }
        g.putImageData(picture, 0, 0);
    });
    // A height for every point of a large sheet; the colours are given later
    const field = (key, height) => keep(key, () => Float32Array.from({ length: SHEET * SHEET }, (_, i) => height(i % SHEET / SHEET, Math.floor(i / SHEET) / SHEET)));

    // Lines between stones
    const cracks = owner => keep(`${owner}|cracks`, () => {
        const random = dice(9), stones = Array.from({ length: 46 }, () => [random(), random()]);
        return pixels(SHEET, (x, y) => {
            const u = x + (noise(x * 9, y * 9, 3) - 0.5) * 0.09, v = y + (noise(x * 9 + 5, y * 9 + 3, 3) - 0.5) * 0.09;
            let first = 9, second = 9;
            for (const [sx, sy] of stones) {
                const away = Math.hypot(u - sx, v - sy);
                if (away < first) { second = first; first = away; } else if (away < second) second = away;
            }
            return [255, 255, 255, 255 * Math.max(0, 1 - (second - first) * 24) ** 1.5];
        });
    });
    const tinted = (picture, color) => sheet(SHEET, g => {
        g.drawImage(picture, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color;
        g.fillRect(0, 0, SHEET, SHEET);
    });

    // ── Brushes ──

    const box = (g, pad, round) => {
        const side = 1 - 2 * pad;
        g.beginPath();
        if (g.roundRect) g.roundRect(pad, pad, side, side, round);
        else g.rect(pad, pad, side, side); // old browsers
    };
    const inside = (g, pad, round) => { box(g, pad, round); g.clip(); };
    const fill = (g, color) => { g.fillStyle = color; g.fill(); };
    const all = (g, color) => { g.fillStyle = color; g.fillRect(0, 0, 1, 1); };
    const stops = (gradient, list) => { list.forEach(([at, color]) => gradient.addColorStop(at, color)); return gradient; };
    const line = (g, x0, y0, x1, y1, ...list) => stops(g.createLinearGradient(x0, y0, x1, y1), list);
    const spot = (g, x, y, radius, ...list) => stops(g.createRadialGradient(x, y, 0, x, y, radius), list);
    const shine = part => `rgba(255,255,255,${part})`;

    // Light on the upper edge, shadow on the lower one
    function bevel(g, pad, round, up, down) {
        g.save();
        inside(g, pad, round);
        box(g, pad, round);
        g.lineWidth = 0.05;
        g.strokeStyle = line(g, 0, 0, 1, 1, [0, shine(up)], [0.5, shine(0)], [0.52, 'rgba(0,0,0,0)'], [1, `rgba(0,0,0,${down})`]);
        g.stroke();
        g.restore();
    }
    // A part of a large sheet that slowly wanders about it
    function drift(g, picture, place, time, size) {
        const side = SHEET * size, free = SHEET - side;
        g.drawImage(picture, free * (0.5 + 0.5 * Math.sin(time * 0.13 + place * 1.7)), free * (0.5 + 0.5 * Math.cos(time * 0.11 + place * 2.3)), side, side, 0, 0, 1, 1);
    }
    function sparkle(g, x, y, long, thin, part) {
        g.fillStyle = shine(part);
        for (const [a, b] of [[long, thin], [thin, long]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }
    }

    // The sixteen facets of a cut stone: three corners each
    const FACETS = (() => {
        const a = 0.085, b = 0.3, m = 0.5, c = 0.7, d = 0.915;
        return [
            [a, a, m, a, b, b], [m, a, d, a, c, b], [m, a, c, b, b, b], [d, a, d, m, c, b], [d, m, d, d, c, c], [d, m, c, c, c, b],
            [d, d, m, d, c, c], [m, d, a, d, b, c], [m, d, b, c, c, c], [a, d, a, m, b, c], [a, m, a, a, b, b], [a, m, b, b, b, c],
            [b, b, c, b, m, m], [c, b, c, c, m, m], [c, c, b, c, m, m], [b, c, b, b, m, m]
        ];
    })();

    // ── The skins ──

    const list = [
        {
            id: 'cube-stickerless', tier: 'basic', price: 300, edge: '#1b2130',
            name: { ru: 'Цветной пластик', en: 'Stickerless' },
            description: { ru: 'Без наклеек: кубик целиком из цветного пластика.', en: 'No stickers: the whole cube is made of coloured plastic.' },
            tile(g, color) {
                all(g, dark(color, 0.45));
                box(g, 0.025, 0.13);
                fill(g, color);
                bevel(g, 0.025, 0.13, 0.45, 0.28);
            }
        },
        {
            id: 'cube-white', tier: 'basic', price: 400, edge: '#dfe4ec',
            name: { ru: 'Белый корпус', en: 'White Plastic' },
            description: { ru: 'Классические наклейки на белом пластике.', en: 'Classic stickers on white plastic.' },
            tile(g, color) {
                all(g, '#eef1f6');
                g.strokeStyle = '#c3cad6';
                g.lineWidth = 0.02;
                g.strokeRect(0, 0, 1, 1);
                box(g, 0.1, 0.14);
                fill(g, color === WHITE ? '#c9d1de' : color);
            }
        },
        {
            id: 'cube-pastel', tier: 'basic', price: 600, edge: '#3a4256',
            colors: { R: '#f58a94', L: '#fbb98a', U: '#fbf7f2', D: '#f8e48c', F: '#8fd6a6', B: '#8db4f4' },
            name: { ru: 'Пастель', en: 'Pastel' },
            description: { ru: 'Мягкие, спокойные цвета.', en: 'Soft, calm colours.' },
            tile(g, color) {
                all(g, '#3a4256');
                box(g, 0.06, 0.2);
                fill(g, line(g, 0, 0, 0, 1, [0, light(color, 0.22)], [1, color]));
            }
        },
        {
            id: 'cube-dots', tier: 'basic', price: 900, edge: '#141a28',
            name: { ru: 'Кружочки', en: 'Dots' },
            description: { ru: 'Круглые выпуклые наклейки.', en: 'Round raised stickers.' },
            tile(g, color) {
                all(g, '#141a28');
                box(g, 0.02, 0.1);
                fill(g, '#1f2738');
                g.beginPath();
                g.arc(0.5, 0.5, 0.39, 0, 7);
                fill(g, spot(g, 0.38, 0.34, 0.62, [0, light(color, 0.45)], [0.45, color], [1, dark(color, 0.32)]));
            }
        },
        {
            id: 'cube-carbon', tier: 'textures', price: 1200, edge: '#0c0e12',
            name: { ru: 'Карбон', en: 'Carbon' },
            description: { ru: 'Корпус из углеволокна, плетение видно и на наклейках.', en: 'A carbon fibre body; the weave is seen on the stickers too.' },
            tile(g, color) {
                const weave = (low, high) => {
                    const side = 0.1;
                    for (let i = 0; i < 100; i++) {
                        const x = i % 10 * side, y = Math.floor(i / 10) * side, across = (i + Math.floor(i / 10)) % 2;
                        g.fillStyle = line(g, across ? x : 0, across ? 0 : y, across ? x + side : 0, across ? 0 : y + side, [0, low], [0.5, high], [1, low]);
                        g.fillRect(x, y, side + 0.002, side + 0.002);
                    }
                };
                weave('#14161b', '#3a3f49');
                inside(g, 0.09, 0.13);
                weave(dark(color, 0.42), color);
                all(g, line(g, 0, 0, 1, 1, [0, shine(0.35)], [0.45, shine(0)]));
            }
        },
        {
            id: 'cube-wood', tier: 'textures', price: 1500, edge: '#3a2415', kinds: 3,
            name: { ru: 'Дерево', en: 'Wood' },
            description: { ru: 'Крашеные дощечки с рисунком годовых колец.', en: 'Painted boards with the pattern of the rings.' },
            tile(g, color, kind) {
                const board = (paint, seed) => pixels(112, (x, y) => {
                    const rings = Math.sin((noise(x * 1.2 + seed * 7, y * 2.2 + seed * 3, 3) * 9 + y * 5) * 5) * 0.5 + 0.5;
                    const fibre = noise(x * 3, y * 60 + seed, 2);
                    return rgb(paint).map(value => value * (0.62 + rings * 0.28 + fibre * 0.2));
                });
                g.drawImage(keep('cube-wood|body', () => board('#8a5a33', 9)), 0, 0, 1, 1);
                g.save();
                inside(g, 0.08, 0.07);
                g.drawImage(board(color === WHITE ? '#f4e6cf' : mix(color, '#c98d55', 0.16), kind), 0, 0, 1, 1);
                g.restore();
                bevel(g, 0.08, 0.07, 0.4, 0.5);
            }
        },
        {
            id: 'cube-marble', tier: 'textures', price: 1900, edge: '#26221c', kinds: 3,
            name: { ru: 'Мрамор', en: 'Marble' },
            description: { ru: 'Полированный камень с прожилками в золотой окантовке.', en: 'Polished stone with veins in a golden frame.' },
            tile(g, color, kind) {
                all(g, '#1d1a17');
                box(g, 0.055, 0.1);
                fill(g, line(g, 0, 0, 1, 1, [0, '#f6dd95'], [0.5, '#a87a2c'], [1, '#f0d184']));
                inside(g, 0.085, 0.08);
                g.drawImage(pixels(112, (x, y) => {
                    const u = x + kind * 1.7, cloud = noise(u * 3, y * 3, 5);
                    const vein = Math.max(0, 1 - Math.abs(Math.sin((u * 2 + y * 3 + cloud * 5) * 2.6)) * 5);
                    return rgb(color).map(value => {
                        const stone = value * (0.72 + cloud * 0.36);
                        return color === WHITE ? stone * (1 - vein * 0.45) : stone + (255 - stone) * vein * 0.65;
                    });
                }), 0, 0, 1, 1);
                all(g, line(g, 0, 0, 1, 1, [0.1, shine(0.3)], [0.38, shine(0.04)], [0.4, shine(0)]));
            }
        },
        {
            id: 'cube-pixels', tier: 'textures', price: 2300, edge: '#10131b', kinds: 4,
            name: { ru: 'Пиксели', en: 'Pixels' },
            description: { ru: 'Каждая наклейка сложена из блоков, как в старых играх.', en: 'Every sticker is built of blocks, as in old games.' },
            tile(g, color, kind) {
                all(g, '#10131b');
                const random = dice(kind * 97 + 13), side = 0.9 / 7;
                for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
                    const change = !i || !j ? 0.28 : i === 6 || j === 6 ? -0.34 : (random() - 0.5) * 0.34;
                    g.fillStyle = change > 0 ? light(color, change) : dark(color, -change);
                    g.fillRect(0.05 + i * side, 0.05 + j * side, side + 0.002, side + 0.002);
                }
            }
        },
        {
            id: 'cube-neon', tier: 'animated', price: 2800, edge: '#05070d', flat: 0.35,
            name: { ru: 'Неон', en: 'Neon' },
            description: { ru: 'Светящиеся рамки медленно дышат в темноте.', en: 'Glowing frames slowly breathe in the dark.' },
            tile(g, color) {
                all(g, '#05070d');
                box(g, 0.1, 0.16);
                fill(g, alpha(color, 0.13));
            },
            over(g, color, place, time) {
                const breath = 0.72 + 0.28 * Math.sin(time * 1.8 + place * 0.7);
                g.globalCompositeOperation = 'lighter';
                box(g, 0.14, 0.14);
                for (const [width, part] of [[0.2, 0.12], [0.11, 0.25], [0.05, 0.95]]) {
                    g.lineWidth = width;
                    g.strokeStyle = alpha(part > 0.5 ? light(color, 0.3) : color, part * breath);
                    g.stroke();
                }
            }
        },
        {
            id: 'cube-candy', tier: 'animated', price: 3300, edge: '#2a1230',
            name: { ru: 'Леденцы', en: 'Candy' },
            description: { ru: 'Прозрачная карамель, внутри поднимаются пузырьки.', en: 'Clear caramel with bubbles rising inside.' },
            tile(g, color) {
                all(g, '#2a1230');
                box(g, 0.05, 0.26);
                fill(g, spot(g, 0.5, 0.75, 0.8, [0, light(color, 0.38)], [0.6, color], [1, dark(color, 0.35)]));
            },
            over(g, color, place, time) {
                inside(g, 0.05, 0.26);
                const random = dice(place * 31 + 3), rim = color === WHITE ? 'rgba(120,140,175,.6)' : shine(0.7);
                g.lineWidth = 0.008;
                g.strokeStyle = rim;
                g.fillStyle = color === WHITE ? 'rgba(120,140,175,.18)' : shine(0.28);
                for (let k = 0; k < 6; k++) {
                    const x = 0.15 + random() * 0.7, radius = 0.02 + random() * 0.045, y = 1.05 - ((time * (0.07 + random() * 0.09) + random()) % 1) * 1.1;
                    g.beginPath();
                    g.arc(x + Math.sin(time + k) * 0.02, y, radius, 0, 7);
                    g.fill();
                    g.stroke();
                }
                g.beginPath();
                g.ellipse(0.42, 0.17, 0.26, 0.065, -0.12, 0, 7);
                fill(g, shine(0.62));
            }
        },
        {
            id: 'cube-gloss', tier: 'animated', price: 3900, edge: '#0e1420',
            name: { ru: 'Блеск', en: 'Gloss' },
            description: { ru: 'Глянцевый лак, по всему кубику пробегает блик.', en: 'Glossy varnish; a gleam runs over the whole cube.' },
            tile(g, color) {
                all(g, '#0e1420');
                box(g, 0.06, 0.13);
                fill(g, line(g, 0, 0, 0, 1, [0, light(color, 0.4)], [0.48, light(color, 0.06)], [0.5, dark(color, 0.16)], [1, dark(color, 0.02)]));
                bevel(g, 0.06, 0.13, 0.8, 0.5);
            },
            over(g, color, place, time, [u, v]) {
                const x = ((time * 0.55) % 2.6) * 3 - 2 - u - v * 0.5;
                if (x < -1.3 || x > 1) return; // not here now
                inside(g, 0.06, 0.13);
                all(g, line(g, x, 0, x + 0.9, 0.45, [0, shine(0)], [0.42, shine(0.25)], [0.5, shine(0.95)], [0.58, shine(0.25)], [1, shine(0)]));
            }
        },
        {
            id: 'cube-glass', tier: 'advanced', price: 5500, edge: 'rgba(150,190,235,.1)', clear: true,
            name: { ru: 'Стекло', en: 'Glass' },
            description: { ru: 'Прозрачный кубик: сквозь него видна обратная сторона.', en: 'A clear cube: the far side is seen through it.' },
            tile(g, color) {
                all(g, 'rgba(170,205,245,.1)');
                g.strokeStyle = 'rgba(190,215,245,.6)';
                g.lineWidth = 0.02;
                g.strokeRect(0.005, 0.005, 0.99, 0.99);
                box(g, 0.1, 0.12);
                fill(g, line(g, 0, 0, 1, 1, [0, alpha(light(color, 0.3), 0.72)], [0.5, alpha(color, 0.5)], [1, alpha(color, 0.78)]));
                bevel(g, 0.1, 0.12, 1, 0.25);
            },
            over(g, color, place, time, [u], tilt) {
                inside(g, 0.1, 0.12);
                const x = tilt * 2.4 - u * 0.35;
                all(g, line(g, x - 0.5, 0, x + 0.2, 0.5, [0, shine(0)], [0.5, shine(0.55)], [0.53, shine(0.06)], [1, shine(0)]));
            }
        },
        {
            id: 'cube-ice', tier: 'advanced', price: 6200, edge: '#9fcbe6', kinds: 3,
            name: { ru: 'Лёд', en: 'Ice' },
            description: { ru: 'Цвета вморожены в лёд, по граням вспыхивает иней.', en: 'Colours frozen into ice; frost flashes on the sides.' },
            tile(g, color, kind) {
                g.drawImage(keep('cube-ice|body', () => pixels(96, (x, y) => {
                    const cloud = noise(x * 5, y * 5);
                    return [150 + cloud * 90, 200 + cloud * 55, 232 + cloud * 23];
                })), 0, 0, 1, 1);
                g.save();
                inside(g, 0.1, 0.1);
                const deep = rgb(color === WHITE ? '#f4fbff' : color);
                g.drawImage(pixels(112, (x, y) => {
                    const cloud = noise(x * 4 + kind * 3, y * 4 + kind, 5), edge = Math.min(x, y, 1 - x, 1 - y);
                    const frost = Math.min(0.9, (Math.max(0, 1 - (edge - 0.1) * 4.5) * (0.35 + cloud * 0.75)) ** 2);
                    return deep.map((value, i) => value * (0.72 + cloud * 0.4) * (1 - frost) + [225, 244, 255][i] * frost);
                }), 0, 0, 1, 1);
                g.globalAlpha = 0.6;
                g.drawImage(cracks('cube-ice'), kind * 40, kind * 27, 87, 87, 0, 0, 1, 1);
                g.restore();
                bevel(g, 0.1, 0.1, 0.9, 0.2);
            },
            over(g, color, place, time) {
                g.globalCompositeOperation = 'lighter';
                for (let k = 0; k < 3; k++) {
                    const random = dice(place * 17 + k * 5 + 2), part = Math.max(0, Math.sin(time * 1.3 + random() * 20 + place)) ** 10;
                    if (part > 0.03) sparkle(g, 0.12 + random() * 0.76, 0.12 + random() * 0.76, 0.14 * part, 0.012, part);
                }
            }
        },
        {
            id: 'cube-hologram', tier: 'advanced', price: 7000, edge: '#12121c',
            name: { ru: 'Голограмма', en: 'Hologram' },
            description: { ru: 'Плёнка переливается радугой, когда кубик крутится.', en: 'A film that shimmers like a rainbow as the cube turns.' },
            tile(g, color) {
                all(g, '#12121c');
                box(g, 0.05, 0.12);
                fill(g, mix(color, '#aab2c8', 0.1));
            },
            over(g, color, place, time, [u, v], tilt) {
                inside(g, 0.05, 0.12);
                const shift = (u + v * 0.6) * 0.2 + tilt * 2.2 + time * 0.06, random = dice(place + 3);
                for (let k = 0; k < 9; k++) {
                    const x = k / 4.5 - 0.9;
                    g.fillStyle = `hsla(${(((k / 16 + shift) % 1 + 1) % 1 * 360).toFixed()},100%,70%,.19)`;
                    g.beginPath();
                    for (const [px, py] of [[x, 0], [x + 0.22, 0], [x + 0.02, 1], [x - 0.2, 1]]) g.lineTo(px, py);
                    g.fill();
                }
                for (let k = 0; k < 16; k++) {
                    const x = random(), y = random(), part = Math.max(0, Math.sin(random() * 30 + tilt * 40 + time)) ** 4;
                    if (part < 0.05) continue;
                    g.fillStyle = shine(part);
                    g.beginPath();
                    for (const [px, py] of [[0, -0.03], [0.03, 0], [0, 0.03], [-0.03, 0]]) g.lineTo(x + px, y + py);
                    g.fill();
                }
            }
        },
        {
            id: 'cube-volcano', tier: 'advanced', price: 7800, edge: '#0d0807', flat: 0.4, kinds: 3,
            name: { ru: 'Вулкан', en: 'Volcano' },
            description: { ru: 'Чёрный камень, в трещинах светится магма цвета грани.', en: 'Black stone; magma of the side’s colour glows in the cracks.' },
            tile(g, color, kind) {
                g.drawImage(pixels(96, (x, y) => {
                    const stone = noise(x * 7 + kind * 5, y * 7) * 62 + 6;
                    return [stone * 1.1, stone * 0.92, stone * 0.9];
                }), 0, 0, 1, 1);
                box(g, 0.05, 0.12);
                fill(g, spot(g, 0.5, 0.5, 0.6, [0, alpha(color, 0.62)], [1, alpha(color, 0.24)]));
            },
            over(g, color, place, time) {
                const magma = keep(`cube-volcano|${color}`, () => {
                    const lines = cracks('cube-volcano'), hot = tinted(lines, light(color, 0.55));
                    const glow = tinted(lines, color), small = sheet(64, s => s.drawImage(glow, 0, 0, 64, 64));
                    return sheet(SHEET, s => {
                        s.globalCompositeOperation = 'lighter';
                        // Small and large again: soft light in every browser
                        for (let k = 0; k < 2; k++) s.drawImage(small, 0, 0, SHEET, SHEET);
                        s.drawImage(hot, 0, 0);
                    });
                });
                inside(g, 0.05, 0.12);
                g.globalCompositeOperation = 'lighter';
                g.globalAlpha = 0.78 + 0.22 * Math.sin(time * 1.4 + place * 0.9);
                g.drawImage(magma, place % 5 * 41, place % 7 * 28, 84, 84, 0, 0, 1, 1);
            }
        },
        {
            id: 'cube-metal', tier: 'legendary', price: 8800, edge: '#1a1d24',
            name: { ru: 'Жидкий металл', en: 'Liquid Metal' },
            description: { ru: 'Цветной хром течёт и отражает свет.', en: 'Coloured chrome flows and reflects the light.' },
            tile(g) {
                all(g, '#1a1d24');
                box(g, 0.035, 0.14);
                fill(g, line(g, 0, 0, 1, 1, [0, '#f2f5fa'], [0.5, '#5d6676'], [1, '#dfe5ee']));
            },
            over(g, color, place, time) {
                const metal = keep(`cube-metal|${color}`, () => {
                    const flow = field('cube-metal|flow', (x, y) => (Math.sin((noise(x * 3, y * 3, 3) * 7 + noise(x * 3 + 9, y * 3 + 4, 3) * 5 + x * 2) * 3.1) * 0.5 + 0.5) ** 1.6);
                    const base = rgb(color === WHITE ? '#cfd6e2' : color);
                    return pixels(SHEET, (x, y, i) => base.map(value => flow[i] < 0.55 ? value * (0.16 + flow[i] * 1.55) : value + (255 - value) * ((flow[i] - 0.55) / 0.45) ** 1.3));
                });
                inside(g, 0.07, 0.12);
                drift(g, metal, place, time * 2.4, 0.3);
            }
        },
        {
            id: 'cube-galaxy', tier: 'legendary', price: 9400, edge: '#05060f', flat: 0.35,
            name: { ru: 'Галактика', en: 'Galaxy' },
            description: { ru: 'Наклейки как окна в космос: туманности и звёзды плывут внутри.', en: 'Stickers like windows into space: nebulae and stars drift inside.' },
            tile(g, color) {
                all(g, '#05060f');
                box(g, 0.05, 0.14);
                fill(g, mix(color, '#05060f', 0.55));
            },
            over(g, color, place, time) {
                const nebula = keep(`cube-galaxy|${color}`, () => {
                    const gas = field('cube-galaxy|gas', (x, y) => Math.min(1, Math.max(0, noise(x * 4, y * 4, 5) * 1.9 - 0.7) * 0.9 + Math.max(0, noise(x * 4 + 20, y * 4 + 7, 5) * 1.8 - 0.75) * 0.5));
                    const base = rgb(color);
                    return pixels(SHEET, (x, y, i) => base.map(value => gas[i] < 0.6 ? value * (0.3 + gas[i] * 1.15) : value + (255 - value) * (gas[i] - 0.6) * 1.9));
                });
                const stars = keep('cube-galaxy|stars', () => sheet(SHEET, s => {
                    const random = dice(5);
                    for (let k = 0; k < 420; k++) {
                        s.fillStyle = shine(0.45 + random() * 0.55);
                        s.beginPath();
                        s.arc(random() * SHEET, random() * SHEET, random() ** 5 * 1.6 + 0.35, 0, 7);
                        s.fill();
                    }
                }));
                g.save();
                inside(g, 0.05, 0.14);
                drift(g, nebula, place, time * 1.5, 0.34);
                g.globalCompositeOperation = 'lighter';
                g.globalAlpha = 0.75 + 0.25 * Math.sin(time * 2 + place);
                drift(g, stars, place + 3, time * 2.4, 0.38);
                g.restore();
                box(g, 0.05, 0.14);
                g.lineWidth = 0.022;
                g.strokeStyle = alpha(light(color, 0.35), 0.85);
                g.stroke();
            }
        },
        {
            id: 'cube-diamond', tier: 'legendary', price: 10000, edge: '#3a2a0c',
            name: { ru: 'Бриллиант', en: 'Diamond' },
            description: { ru: 'Огранённые камни в золотой оправе, грани вспыхивают при повороте.', en: 'Cut stones in a golden setting; the facets flash as it turns.' },
            tile(g, color) {
                all(g, '#2a1e0a');
                box(g, 0.02, 0.1);
                fill(g, line(g, 0, 0, 1, 1, [0, '#fff0b8'], [0.3, '#c8962f'], [0.55, '#ffe08a'], [1, '#8f651a']));
                box(g, 0.085, 0.07);
                fill(g, dark(color, 0.5));
            },
            over(g, color, place, time, at, tilt) {
                const stone = color === WHITE ? '#dbe9f8' : color;
                inside(g, 0.085, 0.07);
                g.lineWidth = 0.008;
                g.strokeStyle = shine(0.35);
                FACETS.forEach(([ax, ay, bx, by, cx, cy], k) => {
                    const bright = Math.sin(k * 2.4 + tilt * 26 + time * 0.9 + place * 1.3) * 0.5;
                    g.beginPath();
                    g.moveTo(ax, ay);
                    g.lineTo(bx, by);
                    g.lineTo(cx, cy);
                    g.closePath();
                    fill(g, bright < 0 ? dark(stone, -bright) : light(stone, bright * 1.35));
                    g.stroke();
                });
                const flash = Math.max(0, Math.sin(time * 1.1 + place * 2.1 + tilt * 9)) ** 14;
                if (flash < 0.03) return;
                g.globalCompositeOperation = 'lighter';
                sparkle(g, 0.3 + place * 7 % 5 * 0.1, 0.3 + place * 3 % 5 * 0.1, 0.34 * flash, 0.018, flash);
            }
        }
    ].map(skin => ({ ...skin, kind: 'cube' }));

    // One sticker: `face` is its letter, the canvas is already turned so that the tile is 0..1
    function paint(g, skin, face, plain, place, time, at, tilt) {
        const color = skin.colors?.[face] || plain, kind = skin.kinds ? (place * 7 + 3) % skin.kinds : 0;
        g.drawImage(keep(`${skin.id}|${color}|${kind}`, () => sheet(TILE, own => {
            own.scale(TILE, TILE);
            skin.tile(own, color, kind);
        })), 0, 0, 1, 1);
        if (!skin.over) return;
        g.save();
        skin.over(g, color, place, time, at, tilt);
        g.restore();
    }

    // ── Previews in the shop: cubes that sway and turn ──

    const views = new Map(); // canvas: what it shows
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const calm = () => Economy.on || still.matches;
    let request = 0, last = 0, time = 3;

    const markup = (skin, turns = false) => `<canvas class="cube-preview" data-cube-skin="${skin?.id || ''}"${turns ? ' data-turns' : ''} aria-hidden="true"></canvas>`;
    const turned = (state, move) => ScrambleNet.turned('3x3', state, move);
    const MOVES = ['R', "U'", 'F', "R'", 'U', "F'"];

    function start(host) {
        host?.querySelectorAll('canvas[data-cube-skin]').forEach((canvas, i) => {
            if (views.has(canvas)) return;
            const shown = { skin: list.find(({ id }) => id === canvas.dataset.cubeSkin) || null, near: true, view: { yaw: -0.62, pitch: 0.5 } };
            shown.state = ['R', 'U', 'F', "L'", 'D'].reduce(turned, [...'ULFRBD'].flatMap(face => Array(9).fill(face)));
            shown.next = time + 1 + i * 0.35 % 2;
            shown.step = i;
            shown.watcher = new IntersectionObserver(entries => { shown.near = entries.at(-1).isIntersecting; });
            shown.watcher.observe(canvas);
            if ('turns' in canvas.dataset) LiveCube.dragging(canvas, () => shown.view, view => { shown.view = view; shown.held = true; shown.drawn = 1; });
            views.set(canvas, shown);
        });
        if (!request && views.size) request = requestAnimationFrame(frame);
    }

    function frame(now) {
        request = 0;
        for (const [canvas, { watcher }] of views) if (!canvas.isConnected) { watcher.disconnect(); views.delete(canvas); }
        // The window is closed: start() is called again when it opens
        if (![...views.keys()].some(canvas => canvas.closest('.visible') && canvas.offsetWidth)) return forget(window.progression?.cubeSkin());
        request = requestAnimationFrame(frame);
        if (document.hidden || now - last < 30) return;
        const passed = Math.min(0.1, (now - last) / 1000), quiet = calm();
        last = now;
        if (!quiet) time += passed;
        let fresh = 0;
        for (const [canvas, shown] of views) {
            if (!shown.near || !canvas.offsetWidth || (quiet && shown.drawn === canvas.offsetWidth)) continue;
            // The first picture of a skin takes a while: one in a frame, so that the window does not stop
            if (!shown.drawn && fresh++) continue;
            if (shown.move && (shown.part += passed * 2.6) >= 1) {
                shown.state = turned(shown.state, shown.move);
                shown.move = null;
                shown.next = time + 1.6;
            } else if (!shown.move && !quiet && time > shown.next) {
                shown.move = MOVES[shown.step++ % MOVES.length];
                shown.part = 0;
            }
            const yaw = shown.view.yaw + (shown.held || quiet ? 0 : Math.sin(time * 0.6) * 0.28);
            LiveCube.draw(canvas, { state: shown.state, move: shown.move, part: shown.part, pose: LiveCube.poseOf({ ...shown.view, yaw }), skin: shown.skin, time });
            shown.drawn = canvas.offsetWidth;
        }
    }

    return { list, paint, markup, start, calm };
})();
