/* ============================================================
   Next Cube Pro -- picture with the results
   ============================================================ */

extendClass(CubeTimer, class {
    // ════════════════════════════════════════
    //  EXPORT IMAGE
    // ════════════════════════════════════════

    initExportImageUI() {
        this._exportFormat = 'story';
        this._exportSessionId = null; // null = current session

        DOM('exportImageBtn')?.addEventListener('click', () => {
            this._openExportImageModal();
        });

        const closeModal = () => {
            DOM('exportImgOverlay').classList.add('hidden');
        };
        document.getElementById('exportImgClose')?.addEventListener('click', closeModal);
        document.getElementById('exportImgCancelBtn')?.addEventListener('click', closeModal);

        document.querySelectorAll('.export-format-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.export-format-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this._exportFormat = btn.dataset.format;
                this._drawExportCard();
            });
        });

        ['exportOptBest', 'exportOptTrend', 'exportOptCount', 'exportOptDiscipline'].forEach(id => {
            document.getElementById(id)?.addEventListener('change', () => this._drawExportCard());
        });

        DOM('exportSessionSelect')?.addEventListener('change', (e) => {
            this._exportSessionId = e.target.value;
            this._drawExportCard();
        });

        DOM('exportImgDownloadBtn')?.addEventListener('click', () => {
            this._downloadExportCard();
            window.dispatchEvent(new CustomEvent('progressionevent', { detail: { type: 'imageSaved' } }));
        });
    }

    _openExportImageModal() {
        // Populate session dropdown
        const sel = DOM('exportSessionSelect');
        if (sel) {
            sel.innerHTML = '';
            Object.values(this.sessions).forEach(s => {
                const opt = document.createElement('option');
                opt.value = s.id;
                opt.textContent = `${this._sessionLabel(s)} (${tr('solvesCount', { n: s.solves.length })})`;
                if (s.id === this._statSession().id) opt.selected = true;
                sel.appendChild(opt);
            });
            this._exportSessionId = this._statSession().id;
        }
        DOM('exportImgOverlay').classList.remove('hidden');
        this._drawExportCard();
    }

    _drawExportCard() {
        const canvas = DOM('exportImgCanvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        const dims = {
            story: { w: 1080, h: 1920 },
            post: { w: 1080, h: 1080 },
            wide: { w: 1920, h: 1080 }
        };
        const { w, h } = dims[this._exportFormat] || dims.story;
        canvas.width = w;
        canvas.height = h;

        const includeBest = document.getElementById('exportOptBest')?.checked ?? true;
        const includeTrend = document.getElementById('exportOptTrend')?.checked ?? true;
        const includeCount = document.getElementById('exportOptCount')?.checked ?? true;
        const includeDiscipline = document.getElementById('exportOptDiscipline')?.checked ?? true;

        const sid = this._exportSessionId || this.currentSessionId;
        const session = this.sessions[sid] || this.sessions[this.currentSessionId];
        const solves = session?.solves || [];

        const disciplineLabel = ScrambleGenerator.getLabel(session?.discipline || '3x3');
        const totalSolves = solves.length;
        const excl = new Set((session?.subsessions || []).filter(ss => ss.excludeFromAvg).flatMap(ss => ss.solveIds));
        const results = solves.filter(s => !excl.has(s.id)).map(CubeStats.result);
        const validTimes = results.filter(Number.isFinite);
        const best = CubeStats.min(results);
        // Newest solves first; a DNF counts, as everywhere else on the site
        const calcAo = n => results.length >= n ? CubeStats.average(results.slice(0, n)) : null;
        const ao5 = calcAo(5), ao12 = calcAo(12);

        const trendData = (() => {
            if (validTimes.length < 20) return null;
            const n2 = Math.min(50, Math.floor(validTimes.length / 2));
            const recent = validTimes.slice(0, n2), older = validTimes.slice(validTimes.length - n2);
            const avgR = recent.reduce((a, b) => a + b, 0) / recent.length;
            const avgO = older.reduce((a, b) => a + b, 0) / older.length;
            const diff = avgO - avgR, pct = Math.abs(diff / avgO * 100);
            return { pct: pct.toFixed(1), direction: pct < 0.5 ? 'flat' : (diff > 0 ? 'up' : 'down') };
        })();

        const lang = isRu() ? 'ru-RU' : 'en-US';
        const dateStr = new Date().toLocaleDateString(lang, { year: 'numeric', month: 'long', day: 'numeric' });
        const sparkData = [...solves].reverse().filter(s => !s.dnf).map(s => s.time + (s.penalty || 0));

        const cards = [];
        if (includeBest) {
            cards.push({
                label: tr('cardBestSingle'),
                value: best !== null ? this.formatTime(best) : '—',
                color: '#3b6ea5'
            });
            cards.push({
                label: tr('cardCurrentAo', { n: 5 }),
                value: ao5 !== null ? this.formatTime(ao5) : '—',
                color: '#b07d28'
            });
        }
        if (includeTrend && trendData) {
            const sign = trendData.direction === 'up' ? '−' : trendData.direction === 'down' ? '+' : '~';
            cards.push({
                label: tr('cardTrend'),
                value: `${sign}${trendData.pct}%`,
                color: trendData.direction === 'up' ? '#4c8c5a' : trendData.direction === 'down' ? '#b65454' : '#8a8170'
            });
        } else if (includeBest && ao12 !== null) {
            cards.push({ label: tr('cardCurrentAo', { n: 12 }), value: this.formatTime(ao12), color: '#5a8c5e' });
        }
        if (includeCount) cards.push({ label: tr('cardSolves'), value: String(totalSolves), color: '#7c5ca5' });
        const finalCards = cards.slice(0, 4);

        this._exportWoodBg(ctx, w, h);

        if (this._exportFormat === 'wide') {
            this._exportWide(ctx, w, h, {
                disciplineLabel,
                dateStr,
                includeDiscipline,
                includeTrend,
                finalCards,
                sparkData
            });
        } else {
            this._exportVertical(ctx, w, h, {
                disciplineLabel,
                dateStr,
                includeDiscipline,
                includeTrend,
                finalCards,
                sparkData
            });
        }
    }

    _exportWoodBg(ctx, w, h) {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#5c3d1e');
        bg.addColorStop(0.35, '#4a2f12');
        bg.addColorStop(0.65, '#5c3d1e');
        bg.addColorStop(1, '#3d2409');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.globalAlpha = 0.18;
        for (let i = 0; i < 55; i++) {
            const x0 = Math.random() * w;
            let cx = x0;
            ctx.beginPath();
            ctx.moveTo(x0, 0);
            for (let seg = 0; seg < 8; seg++) {
                cx += (Math.random() - .5) * 28;
                ctx.lineTo(cx, h / 8 * seg);
            }
            ctx.strokeStyle = Math.random() > .5 ? '#2a1505' : '#7a5228';
            ctx.lineWidth = Math.random() * 3 + 0.5;
            ctx.stroke();
        }
        ctx.globalAlpha = 0.055;
        for (let i = 0; i < 2000; i++) {
            ctx.fillStyle = Math.random() > .5 ? '#000' : '#fff';
            ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
        }
        ctx.restore();
        const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.85);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
    }

    _exportPaper(ctx, x, y, w, h, angle = 0) {
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(angle);
        const ox = -w / 2, oy = -h / 2;
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 28;
        ctx.shadowOffsetX = 5;
        ctx.shadowOffsetY = 10;
        this._roundRect(ctx, ox, oy, w, h, 8);
        const pg = ctx.createLinearGradient(ox, oy, ox + w, oy + h);
        pg.addColorStop(0, '#f8f2e4');
        pg.addColorStop(1, '#ede4ce');
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.globalAlpha = 0.055;
        ctx.strokeStyle = '#8b7355';
        ctx.lineWidth = 1;
        for (let ly = oy + 45; ly < oy + h - 12; ly += 30) {
            ctx.beginPath();
            ctx.moveTo(ox + 14, ly);
            ctx.lineTo(ox + w - 14, ly);
            ctx.stroke();
        }
        ctx.restore();
    }

    _exportPin(ctx, x, y, color, scale = 1) {
        const r = Math.round(scale * 13);
        const lc = (hex, a) => {
            const r2 = parseInt(hex.slice(1, 3), 16),
                g2 = parseInt(hex.slice(3, 5), 16),
                b2 = parseInt(hex.slice(5, 7), 16);
            return `rgb(${Math.min(255,r2+a)},${Math.min(255,g2+a)},${Math.min(255,b2+a)})`;
        };
        const dc = (hex, a) => {
            const r2 = parseInt(hex.slice(1, 3), 16),
                g2 = parseInt(hex.slice(3, 5), 16),
                b2 = parseInt(hex.slice(5, 7), 16);
            return `rgb(${Math.max(0,r2-a)},${Math.max(0,g2-a)},${Math.max(0,b2-a)})`;
        };
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        const g = ctx.createRadialGradient(x - r * .3, y - r * .3, r * .08, x, y, r);
        g.addColorStop(0, lc(color, 50));
        g.addColorStop(0.6, color);
        g.addColorStop(1, dc(color, 35));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.beginPath();
        ctx.arc(x - r * .3, y - r * .3, r * .3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fill();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 2;
        ctx.beginPath();
        ctx.moveTo(x - r * .15, y + r * .7);
        ctx.lineTo(x + r * .15, y + r * .7);
        ctx.lineTo(x, y + r * 2.3);
        ctx.closePath();
        ctx.fillStyle = 'rgba(60,40,20,0.75)';
        ctx.fill();
        ctx.restore();
    }

    _exportSpark(ctx, x, y, w, h, data) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        if (data.length < 2) {
            ctx.restore();
            return;
        }
        const s = data.length > 75 ? data.filter((_, i) => i % Math.ceil(data.length / 75) === 0) : data;
        const mn = Math.min(...s), mx = Math.max(...s), rng = (mx - mn) || 1;
        const cp = Math.round(Math.min(w, h) * 0.09);
        const pw = w - cp * 2, ph = h - cp * 2;
        const fy = y + cp + (1 - (s[0] - mn) / rng) * ph;
        const ly2 = y + cp + (1 - (s[s.length - 1] - mn) / rng) * ph;
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(59,110,165,0.2)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + cp, fy);
        ctx.lineTo(x + cp + pw, ly2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        s.forEach((v, i) => {
            const px2 = x + cp + (i / (s.length - 1)) * pw, py = y + cp + (1 - (v - mn) / rng) * ph;
            i === 0 ? ctx.moveTo(px2, py) : ctx.lineTo(px2, py);
        });
        ctx.strokeStyle = '#3b6ea5';
        ctx.lineWidth = Math.max(2.5, Math.round(Math.min(w, h) * 0.015));
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.lineTo(x + cp + pw, y + h - cp);
        ctx.lineTo(x + cp, y + h - cp);
        ctx.closePath();
        ctx.fillStyle = 'rgba(59,110,165,0.08)';
        ctx.fill();
        ctx.font = `500 ${Math.round(Math.min(w,h)*0.08)}px Georgia,serif`;
        ctx.fillStyle = 'rgba(90,75,55,0.55)';
        ctx.textBaseline = 'bottom';
        ctx.textAlign = 'right';
        ctx.fillText(mn.toFixed(2), x + w - cp * .3, y + h - 2);
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillText(mx.toFixed(2), x + cp * .3, y + 4);
        ctx.restore();
    }

    _exportStatOnPaper(ctx, x, y, w, h, label, value, color) {
        const dotR = Math.round(w * 0.038);
        ctx.beginPath();
        ctx.arc(x + Math.round(w * 0.1), y + h * 0.26, dotR, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.textBaseline = 'alphabetic';
        ctx.font = `600 ${Math.round(w*0.098)}px 'Inter',sans-serif`;
        ctx.fillStyle = '#8a7560';
        ctx.fillText(label, x + Math.round(w * 0.08), y + h * 0.53);
        let fSz = Math.round(w * 0.2);
        ctx.font = `700 ${fSz}px Georgia,'Times New Roman',serif`;
        const maxW2 = w * 0.84;
        while (ctx.measureText(value).width > maxW2 && fSz > w * 0.09) {
            fSz--;
            ctx.font = `700 ${fSz}px Georgia,serif`;
        }
        ctx.fillStyle = '#2b2519';
        ctx.fillText(value, x + Math.round(w * 0.08), y + h * 0.84);
    }

    _exportHeader(ctx, x, y, disciplineLabel, dateStr, includeDiscipline, scale) {
        const s = scale;
        ctx.textBaseline = 'alphabetic';
        ctx.font = `700 ${Math.round(55*s)}px Georgia,serif`;
        ctx.fillStyle = '#2b2519';
        ctx.fillText('NEXT CUBE PRO', x, y + Math.round(50 * s));
        ctx.font = `400 ${Math.round(24*s)}px 'Inter',sans-serif`;
        ctx.fillStyle = '#9a8060';
        ctx.fillText(dateStr, x, y + Math.round(50 * s) + Math.round(34 * s));
        let nextY = y + Math.round(50 * s) + Math.round(34 * s) + Math.round(22 * s);
        if (includeDiscipline) {
            const bSz = Math.round(27 * s);
            ctx.font = `600 ${bSz}px 'Inter',sans-serif`;
            const bt = disciplineLabel.toUpperCase();
            const bw = ctx.measureText(bt).width + Math.round(58 * s), bh = Math.round(52 * s);
            this._roundRect(ctx, x, nextY, bw, bh, bh / 2);
            ctx.fillStyle = '#2b2519';
            ctx.fill();
            ctx.fillStyle = '#f0e8d5';
            ctx.fillText(bt, x + Math.round(29 * s), nextY + bh * .67);
            nextY += bh + Math.round(20 * s);
        }
        return nextY;
    }

    _exportStamp(ctx, cx, cy, r) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#8b3a22';
        ctx.lineWidth = Math.round(r * 0.09);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a) * r * .87, cy + Math.sin(a) * r * .87, r * .038, 0, Math.PI * 2);
            ctx.fillStyle = '#8b3a22';
            ctx.fill();
        }
        ctx.globalAlpha = 0.6;
        ctx.font = `700 ${Math.round(r*.52)}px Georgia,serif`;
        ctx.fillStyle = '#8b3a22';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('\u25C8', cx, cy);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.restore();
    }

    _exportVertical(ctx, w, h, { disciplineLabel, dateStr, includeDiscipline, includeTrend, finalCards, sparkData }) {
        const pad = Math.round(w * 0.065);
        const pinColors = ['#c0392b', '#27ae60', '#8e44ad', '#2980b9'];
        const mainH = h > w ? Math.round(h * 0.46) : Math.round(h * 0.4);
        this._exportPaper(ctx, pad, Math.round(h * 0.04), w - pad * 2, mainH, -0.007);
        this._exportPin(ctx, w / 2, Math.round(h * 0.04) + 10, '#c0392b', w / 800);
        const innerX = pad + Math.round(w * 0.055);
        const headTopY = Math.round(h * 0.04) + Math.round(w * 0.045);
        const afterH = this._exportHeader(ctx, innerX, headTopY, disciplineLabel, dateStr, includeDiscipline, w / 800);
        if (includeTrend) {
            const chartY = afterH + Math.round(w * 0.02);
            const chartH = mainH - (chartY - Math.round(h * 0.04)) - Math.round(w * 0.04);
            this._exportSpark(ctx, innerX, chartY, w - pad * 2 - Math.round(w * 0.11), chartH, sparkData);
        }
        const statsTop = Math.round(h * 0.04) + mainH + Math.round(h * 0.03);
        const gap = Math.round(w * 0.04);
        const cw = Math.floor((w - pad * 2 - gap) / 2);
        const ch = h > w ? Math.round(h * 0.165) : Math.round(h * 0.2);
        const angles = [-0.015, 0.01, 0.012, -0.008];
        finalCards.forEach((card, i) => {
            const col = i % 2, row = Math.floor(i / 2);
            const cx2 = pad + col * (cw + gap), cy2 = statsTop + row * (ch + Math.round(h * 0.025));
            this._exportPaper(ctx, cx2, cy2, cw, ch, angles[i] || 0);
            this._exportPin(ctx, cx2 + cw / 2, cy2 + 10, pinColors[i], w / 800);
            this._exportStatOnPaper(ctx, cx2, cy2, cw, ch, card.label, card.value, card.color);
        });
        const sR = Math.round(w * 0.052);
        this._exportStamp(ctx, w - pad - sR, h - pad - sR, sR);
        ctx.font = `400 ${Math.round(w*0.019)}px 'Inter',sans-serif`;
        ctx.fillStyle = 'rgba(220,190,150,0.55)';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(tr('cardMadeWith'), pad, h - Math.round(pad * .38));
    }

    _exportWide(ctx, w, h, { disciplineLabel, dateStr, includeDiscipline, includeTrend, finalCards, sparkData }) {
        const pad = Math.round(h * 0.08);
        const pinColors = ['#c0392b', '#27ae60', '#8e44ad', '#2980b9'];
        const lpW = Math.round(w * 0.43), lpH = h - pad * 2;
        this._exportPaper(ctx, pad, pad, lpW, lpH, -0.007);
        this._exportPin(ctx, pad + lpW / 2, pad + 10, '#c0392b', h / 700);
        const innerX = pad + Math.round(h * 0.07);
        const afterH = this._exportHeader(
            ctx,
            innerX,
            pad + Math.round(h * 0.09),
            disciplineLabel,
            dateStr,
            includeDiscipline,
            h / 700
        );
        if (includeTrend) {
            const chartY = afterH + Math.round(h * 0.03);
            const chartH = lpH - (chartY - pad) - Math.round(h * 0.07);
            this._exportSpark(ctx, innerX, chartY, lpW - Math.round(h * 0.14), chartH, sparkData);
        }
        const rStart = pad + lpW + pad;
        const rW = w - rStart - pad;
        const gap = Math.round(h * 0.04);
        const cw = Math.floor((rW - gap) / 2), ch = Math.floor((lpH - gap) / 2);
        const angles = [-0.014, 0.011, 0.013, -0.009];
        finalCards.forEach((card, i) => {
            const col = i % 2, row = Math.floor(i / 2);
            const cx2 = rStart + col * (cw + gap), cy2 = pad + row * (ch + gap);
            this._exportPaper(ctx, cx2, cy2, cw, ch, angles[i] || 0);
            this._exportPin(ctx, cx2 + cw / 2, cy2 + 10, pinColors[i], h / 700);
            this._exportStatOnPaper(ctx, cx2, cy2, cw, ch, card.label, card.value, card.color);
        });
        const sR = Math.round(h * 0.048);
        this._exportStamp(ctx, w - pad * .6 - sR, h - pad * .6 - sR, sR);
        ctx.font = `400 ${Math.round(h*0.022)}px 'Inter',sans-serif`;
        ctx.fillStyle = 'rgba(220,190,150,0.55)';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(tr('cardMadeWith'), pad, h - Math.round(pad * .28));
    }

    _roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    _downloadExportCard() {
        const canvas = DOM('exportImgCanvas');
        if (!canvas) return;
        canvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const sid = this._exportSessionId || this.currentSessionId;
            const session = this.sessions[sid];
            const name = (session?.name || 'session').replace(/[^a-z0-9а-яё]+/gi, '_');
            a.href = url;
            a.download = `cubetimer_${name}_${Date.now()}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 'image/png');
    }
});
