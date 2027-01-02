/* ============================================================
   Next Cube Pro -- statistics window and charts
   ============================================================ */

extendClass(CubeTimer, class {
    openStatistics() {
        this._initStatisticsUI();
        // Always starts from the current session; the period stays as it was
        const select = DOM('statsSession');
        select.replaceChildren(...Object.entries(this.sessions).filter(([, session]) => session).map(([id, session]) => {
            const option = document.createElement('option');
            option.value = id;
            option.textContent = `${this._sessionLabel(session)} · ${this._puzzleLabel(session)}`;
            return option;
        }));
        select.value = this._statsSessionId = this.currentSessionId;
        window.chartZoomState = null; // the whole chart, not the part seen last time
        DOM('statisticsOverlay').classList.add('visible');
        this._refreshStatistics();
    }

    _initStatisticsUI() {
        if (this._statsTab) return;
        this._statsTab = 'overview';
        const filter = () => {
            this._statsSessionId = DOM('statsSession').value;
            window.chartZoomState = null;
            this._refreshStatistics();
        };
        DOM('statsSession').addEventListener('change', filter);
        DOM('statsPeriod').addEventListener('change', filter);
        DOM('statsTabs').addEventListener('click', event => {
            const tab = event.target.closest('[data-stats-tab]');
            if (!tab) return;
            this._statsTab = tab.dataset.statsTab;
            document.querySelector('.statistics-content').scrollTop = 0;
            this._refreshStatistics();
        });
        window.addEventListener('languagechange', () => this._refreshStatistics());
    }

    // The session chosen in the statistics window
    _statSession() {
        return this.sessions[this._statsSessionId] || this.sessions[this.currentSessionId];
    }

    _statPeriodStart() {
        const period = DOM('statsPeriod').value;
        if (period === 'all') return 0;
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        if (period !== 'today') start.setDate(start.getDate() - Number(period) + 1);
        return start.getTime();
    }

    // Draws the open page; charts need a visible place to measure themselves.
    _refreshStatistics() {
        if (!DOM('statisticsOverlay').classList.contains('visible')) return;
        const from = this._statPeriodStart();
        this._statSolves = (this._statSession()?.solves || []).filter(solve => !from || (solve.timestamp || 0) >= from);

        document.querySelectorAll('[data-stats-tab]').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.statsTab === this._statsTab);
            tab.setAttribute('aria-selected', tab.dataset.statsTab === this._statsTab);
        });
        document.querySelectorAll('[data-stats-page]').forEach(page => page.classList.toggle('hidden', page.dataset.statsPage !== this._statsTab));
        // The period says nothing about subsessions
        DOM('statsPeriod').disabled = this._statsTab === 'subsessions';

        if (!window.Chart && ['charts', 'subsessions'].includes(this._statsTab)) {
            Later.load('charts').then(() => this._refreshStatistics(), () => AppWindows.notice(tr('laterFailed')));
            return;
        }
        if (this._statsTab === 'overview') {
            this.renderStatSummary();
            this.renderTrend();
        } else if (this._statsTab === 'charts') {
            this.renderProgressChart();
            this.renderHistogram();
            this.renderHeatmap();
            this.renderDisciplinePie();
        } else if (this._statsTab === 'stages') {
            AnalysisWindow.renderStats(this._statSolves);
        } else if (this._statsTab === 'mistakes') {
            SolveTags.renderStats(this._statSolves);
        } else {
            this.renderSubsessionStats();
            this.renderSubsessionPie();
        }
    }

    renderStatSummary() {
        const solves = this._statSolves, excluded = this._getExcludedSolveIds(this._statSession());
        const counted = solves.filter(solve => !excluded.has(solve.id));
        const mean = list => list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : null;
        const show = (id, value) => { DOM(id).textContent = value !== null ? this.formatTime(value) : '--'; };

        show('statBestSingle', this.getBestTime(solves));
        show('statBestAo5', this.getBestAverage(5, counted));
        show('statBestAo12', this.getBestAverage(12, counted));
        show('statBestAo100', this.getBestAverage(100, counted));
        show('statSessionAvg', mean(counted.filter(solve => !solve.dnf).map(CubeStats.result)));
        DOM('statTotalSolves').textContent = solves.length;

        const times = solves.filter(solve => !solve.dnf).map(CubeStats.result), average = mean(times);
        show('detailWorstSolve', times.length ? times.reduce((a, b) => Math.max(a, b)) : null);
        show('detailStdDev', times.length > 1 ? Math.sqrt(mean(times.map(time => (time - average) ** 2))) : null);

        const dnf = solves.filter(solve => solve.dnf).length, plusTwo = solves.filter(solve => !solve.dnf && solve.penalty).length;
        const parts = { clean: solves.length - dnf - plusTwo, plusTwo, dnf };
        DOM('detailClean').textContent = parts.clean;
        DOM('detailPenalties').textContent = plusTwo;
        DOM('detailDNFs').textContent = dnf;
        document.querySelectorAll('#penaltyBar [data-part]').forEach(part => { part.style.flexGrow = parts[part.dataset.part]; });
    }

    renderProgressChart() {
        const ctx = document.getElementById('progressChartCanvas').getContext('2d');

        // Destroy existing chart if it exists
        if (window.progressChart && typeof window.progressChart.destroy === 'function') {
            window.progressChart.destroy();
        }

        // Oldest solve first. Averages belong to the solve that completes them.
        const results = this._statSolves.map(CubeStats.result); // newest first
        const labels = results.map((_, i) => i + 1);
        const lines = [
            { toggle: 'toggleSingles', label: tr('singles'), color: '#60a5fa', fill: 'rgba(96, 165, 250, 0.1)', data: results.map(r => r === Infinity ? null : r) },
            { toggle: 'toggleAo5', label: 'Ao5', color: '#4ade80', fill: 'rgba(74, 222, 128, 0.1)', count: 5 },
            { toggle: 'toggleAo12', label: 'Ao12', color: '#fbbf24', fill: 'rgba(251, 191, 36, 0.1)', count: 12 },
            { toggle: 'toggleAo100', label: 'Ao100', color: '#a78bfa', fill: 'rgba(167, 139, 250, 0.1)', count: 100 }
        ];
        const manyPoints = results.length > 300;
        const datasets = lines.filter(line => DOM(line.toggle).checked).map(line => ({
            label: line.label,
            data: (line.data || CubeStats.rolling(results, line.count)).slice().reverse(),
            borderColor: line.color,
            backgroundColor: line.fill,
            borderWidth: 2,
            pointRadius: manyPoints ? 0 : line.count ? 2 : 3,
            pointHoverRadius: line.count ? 4 : 5,
            tension: line.count ? 0.3 : 0.1,
            spanGaps: false
        }));

        // Zoom state — persists across re-renders (e.g. toggle changes)
        const totalPoints = labels.length;
        if (!window.chartZoomState) {
            window.chartZoomState = { xMin: 0, xMax: totalPoints - 1 };
        } else {
            // Clamp to valid range after data change
            window.chartZoomState.xMin = Math.max(0, Math.min(window.chartZoomState.xMin, totalPoints - 1));
            window.chartZoomState.xMax = Math.max(window.chartZoomState.xMin + 9, Math.min(window.chartZoomState.xMax, totalPoints - 1));
        }

        const isLight = document.body.classList.contains('light-theme');
        const textColor    = isLight ? '#222222' : '#e8edf4';
        const mutedColor   = isLight ? '#6b7280' : '#a8b4c8';
        const gridColor    = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';

        window.progressChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    legend: {
                        display: true,
                        position: 'top',
                        labels: {
                            font: { family: 'Manrope', size: 12 },
                            color: textColor
                        }
                    },
                    tooltip: {
                        titleFont: { family: 'Manrope', size: 13 },
                        bodyFont:  { family: 'Manrope', size: 12 },
                        callbacks: {
                            label: (context) => {
                                let label = context.dataset.label || '';
                                if (label) label += ': ';
                                if (context.parsed.y !== null) label += this.formatTime(context.parsed.y);
                                return label;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        min: window.chartZoomState.xMin,
                        max: window.chartZoomState.xMax,
                        title: {
                            display: true,
                            text: tr('chartSolveNumber'),
                            font: { family: 'Manrope', size: 12 },
                            color: textColor
                        },
                        ticks: {
                            font: { family: 'Manrope' },
                            color: mutedColor,
                            maxTicksLimit: 12
                        },
                        grid: { color: gridColor }
                    },
                    y: {
                        title: {
                            display: true,
                            text: tr('chartSeconds'),
                            font: { family: 'Manrope', size: 12 },
                            color: textColor
                        },
                        ticks: {
                            font: { family: 'Manrope' },
                            color: mutedColor,
                            callback: (value) => this.formatTime(value)
                        },
                        grid: { color: gridColor }
                    }
                }
            }
        });

        // Init zoom/drag interactions
        this._initChartZoom(totalPoints);

        // Sync reset button state
        this._updateChartResetBtn(totalPoints);

        ['toggleSingles', 'toggleAo5', 'toggleAo12', 'toggleAo100'].forEach(id => {
            DOM(id).onchange = () => this.renderProgressChart();
        });
    }

    _updateChartResetBtn(totalPoints) {
        const btn = DOM('chartResetZoom');
        if (!btn) return;
        const isZoomed = window.chartZoomState &&
            (window.chartZoomState.xMin > 0 || window.chartZoomState.xMax < totalPoints - 1);
        btn.disabled = !isZoomed;
    }

    _applyChartZoom(newMin, newMax, totalPoints) {
        const MIN_WINDOW = Math.min(10, totalPoints);
        newMin = Math.max(0, Math.round(newMin));
        newMax = Math.min(totalPoints - 1, Math.round(newMax));
        // Enforce minimum window size
        if (newMax - newMin < MIN_WINDOW - 1) {
            const center = (newMin + newMax) / 2;
            newMin = Math.max(0, Math.round(center - MIN_WINDOW / 2));
            newMax = Math.min(totalPoints - 1, newMin + MIN_WINDOW - 1);
        }
        window.chartZoomState = { xMin: newMin, xMax: newMax };

        if (window.progressChart) {
            window.progressChart.options.scales.x.min = newMin;
            window.progressChart.options.scales.x.max = newMax;
            window.progressChart.update('none'); // no animation for smooth feel
        }
        this._updateChartResetBtn(totalPoints);
    }

    _initChartZoom(totalPoints) {
        const container = document.getElementById('progressChartContainer');
        if (!container || totalPoints < 2) return;

        // Clean up previous listeners
        if (container._zoomCleanup) container._zoomCleanup();

        // ── Wheel zoom (Ctrl + Wheel) ──
        const onWheel = (e) => {
            if (!e.ctrlKey) return;
            e.preventDefault();

            const chart = window.progressChart;
            if (!chart) return;

            const rect = container.getBoundingClientRect();
            const chartArea = chart.chartArea;

            // Mouse X relative to chart plot area
            const mouseX = e.clientX - rect.left - chartArea.left;
            const plotWidth = chartArea.right - chartArea.left;
            const ratio = Math.max(0, Math.min(1, mouseX / plotWidth));

            const { xMin, xMax } = window.chartZoomState;
            const span = xMax - xMin;

            // Zoom factor: wheel up = zoom in (smaller span)
            const direction = e.deltaY < 0 ? -1 : 1;
            const factor = direction * 0.15;
            const newSpan = Math.max(9, Math.round(span * (1 + factor)));

            // Pivot around mouse position
            const pivot = xMin + ratio * span;
            let newMin = pivot - ratio * newSpan;
            let newMax = pivot + (1 - ratio) * newSpan;

            this._applyChartZoom(newMin, newMax, totalPoints);
        };

        // ── Drag pan ──
        let dragStart = null;
        let dragStartMin = null;
        let dragStartMax = null;

        const onMouseDown = (e) => {
            if (e.button !== 0) return;
            const chart = window.progressChart;
            if (!chart) return;
            const { xMin, xMax } = window.chartZoomState;
            // Only enable drag if zoomed in
            if (xMin === 0 && xMax === totalPoints - 1) return;

            dragStart = e.clientX;
            dragStartMin = xMin;
            dragStartMax = xMax;
            container.classList.add('dragging');
            e.preventDefault();
        };

        const onMouseMove = (e) => {
            if (dragStart === null) return;
            const chart = window.progressChart;
            if (!chart) return;

            const rect = container.getBoundingClientRect();
            const chartArea = chart.chartArea;
            const plotWidth = chartArea.right - chartArea.left;
            const span = dragStartMax - dragStartMin;

            // Pixels → data units
            const pxDelta = e.clientX - dragStart;
            const dataDelta = -(pxDelta / plotWidth) * span;

            const newMin = dragStartMin + dataDelta;
            const newMax = dragStartMax + dataDelta;

            this._applyChartZoom(newMin, newMax, totalPoints);
        };

        const onMouseUp = () => {
            if (dragStart !== null) {
                dragStart = null;
                container.classList.remove('dragging');
            }
        };

        // Update cursor based on zoom state
        const updateCursor = () => {
            const { xMin, xMax } = window.chartZoomState || {};
            const isZoomed = xMin > 0 || xMax < totalPoints - 1;
            container.classList.toggle('draggable', isZoomed);
        };
        updateCursor();

        // Reset zoom button
        const resetBtn = DOM('chartResetZoom');
        const onReset = () => {
            window.chartZoomState = { xMin: 0, xMax: totalPoints - 1 };
            this._applyChartZoom(0, totalPoints - 1, totalPoints);
            container.classList.remove('draggable');
        };

        container.addEventListener('wheel', onWheel, { passive: false });
        container.addEventListener('mousedown', onMouseDown);
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        if (resetBtn) resetBtn.addEventListener('click', onReset);

        // ── Touch: pinch-to-zoom + drag ──
        let touchDragStartX = null;
        let touchDragStartMin = null;
        let touchDragStartMax = null;
        let pinchStartDist = null;
        let pinchStartMin = null;
        let pinchStartMax = null;

        const getTouchDist = (t) =>
            Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

        const onTouchStart = (e) => {
            if (e.touches.length === 2) {
                // Pinch start
                pinchStartDist = getTouchDist(e.touches);
                pinchStartMin = window.chartZoomState.xMin;
                pinchStartMax = window.chartZoomState.xMax;
                touchDragStartX = null; // cancel any drag
                e.preventDefault();
            } else if (e.touches.length === 1) {
                const { xMin, xMax } = window.chartZoomState;
                if (xMin === 0 && xMax === totalPoints - 1) return; // not zoomed
                touchDragStartX = e.touches[0].clientX;
                touchDragStartMin = xMin;
                touchDragStartMax = xMax;
                e.preventDefault();
            }
        };

        const onTouchMove = (e) => {
            const chart = window.progressChart;
            if (!chart) return;

            if (e.touches.length === 2 && pinchStartDist !== null) {
                e.preventDefault();
                const dist = getTouchDist(e.touches);
                const scale = pinchStartDist / dist; // >1 = zoom in
                const span = pinchStartMax - pinchStartMin;
                const newSpan = Math.max(9, Math.round(span * scale));
                const center = (pinchStartMin + pinchStartMax) / 2;
                this._applyChartZoom(center - newSpan / 2, center + newSpan / 2, totalPoints);
                updateCursor();
            } else if (e.touches.length === 1 && touchDragStartX !== null) {
                e.preventDefault();
                const chartArea = chart.chartArea;
                const plotWidth = chartArea.right - chartArea.left;
                const span = touchDragStartMax - touchDragStartMin;
                const pxDelta = e.touches[0].clientX - touchDragStartX;
                const dataDelta = -(pxDelta / plotWidth) * span;
                this._applyChartZoom(touchDragStartMin + dataDelta, touchDragStartMax + dataDelta, totalPoints);
            }
        };

        const onTouchEnd = (e) => {
            if (e.touches.length < 2) pinchStartDist = null;
            if (e.touches.length === 0) touchDragStartX = null;
        };

        container.addEventListener('touchstart', onTouchStart, { passive: false });
        container.addEventListener('touchmove', onTouchMove, { passive: false });
        container.addEventListener('touchend', onTouchEnd, { passive: true });

        // Cleanup function
        container._zoomCleanup = () => {
            container.removeEventListener('wheel', onWheel);
            container.removeEventListener('mousedown', onMouseDown);
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            if (resetBtn) resetBtn.removeEventListener('click', onReset);
            container.removeEventListener('touchstart', onTouchStart);
            container.removeEventListener('touchmove', onTouchMove);
            container.removeEventListener('touchend', onTouchEnd);
        };
    }

    renderHistogram() {
        const ctx = document.getElementById('histogramCanvas').getContext('2d');

        // Destroy existing chart if it exists
        if (window.histogramChart && typeof window.histogramChart.destroy === 'function') {
            window.histogramChart.destroy();
        }

        const validSolves = this._statSolves.filter(s => !s.dnf);
        if (validSolves.length === 0) {
            return;
        }

        const times = validSolves.map(s => s.time + (s.penalty || 0));
        // At most 25 columns. They are wide enough for 95% of the solves; a few very
        // slow ones share the last column, "60+s".
        const sorted = Float64Array.from(times).sort();
        const usual = sorted[Math.ceil(sorted.length * 0.95) - 1], slowest = sorted[sorted.length - 1];
        const columns = (to, size) => Math.floor(to / size) - Math.floor(sorted[0] / size) + 1;
        let binSize = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find(size => columns(usual, size) <= 24);
        if (!binSize) binSize = Math.ceil((usual - sorted[0]) / 22);
        const min = Math.floor(sorted[0] / binSize) * binSize;
        const binCount = Math.min(columns(slowest, binSize), 25);
        const bins = Array(binCount).fill(0);
        const labels = bins.map((_, i) => `${min + i * binSize}-${min + (i + 1) * binSize}s`);
        if (columns(slowest, binSize) > 25) labels[24] = `${min + 24 * binSize}+s`;

        times.forEach(time => {
            const binIndex = Math.min(Math.floor((time - min) / binSize), binCount - 1);
            bins[binIndex]++;
        });

        window.histogramChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: tr('totalSolves'),
                    data: bins,
                    backgroundColor: '#4a9eff',
                    borderColor: '#3a8eef',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        titleFont: {
                            family: 'Manrope'
                        },
                        bodyFont: {
                            family: 'Manrope'
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            font: {
                                family: 'Manrope',
                                size: 10
                            },
                            color: document.body.classList.contains('light-theme') ? '#6b7280' : '#a8b4c8'
                        },
                        grid: {
                            display: false
                        }
                    },
                    y: {
                        ticks: {
                            font: {
                                family: 'Manrope'
                            },
                            color: document.body.classList.contains('light-theme') ? '#6b7280' : '#a8b4c8',
                            stepSize: 1
                        },
                        grid: {
                            color: document.body.classList.contains('light-theme') ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'
                        }
                    }
                }
            }
        });
    }

    // Shared helper for the pie/doughnut charts below. `entries` is
    // [{label, value, color}]; zero-value entries are dropped so the chart
    // and legend only ever show categories that actually occurred.
    _renderPieChart(canvasId, legendId, chartVarKey, entries) {
        const canvasEl = document.getElementById(canvasId);
        const legendEl = document.getElementById(legendId);
        if (!canvasEl) return;

        if (window[chartVarKey] && typeof window[chartVarKey].destroy === 'function') {
            window[chartVarKey].destroy();
        }

        const filtered = entries.filter(e => e.value > 0);
        const total = filtered.reduce((sum, e) => sum + e.value, 0);

        if (total === 0) {
            if (legendEl) legendEl.innerHTML = '';
            return;
        }

        const ctx = canvasEl.getContext('2d');
        window[chartVarKey] = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: filtered.map(e => e.label),
                datasets: [{
                    data: filtered.map(e => e.value),
                    backgroundColor: filtered.map(e => e.color),
                    borderColor: document.body.classList.contains('light-theme') ? '#ffffff' : '#141928',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        titleFont: { family: 'Manrope' },
                        bodyFont: { family: 'Manrope' },
                        callbacks: {
                            label: (ctx) => {
                                const pct = Math.round((ctx.parsed / total) * 100);
                                return ` ${ctx.label}: ${ctx.parsed} (${pct}%)`;
                            }
                        }
                    }
                }
            }
        });

        if (legendEl) {
            legendEl.innerHTML = filtered.map(e => {
                const pct = Math.round((e.value / total) * 100);
                return `
                    <div class="pie-chart-legend-item">
                        <span class="pie-chart-legend-dot" style="background:${e.color}"></span>
                        <span>${escapeHtml(e.label)}</span>
                        <span class="pie-chart-legend-value">${e.value} (${pct}%)</span>
                    </div>
                `;
            }).join('');
        }
    }

    // How many solves went to each puzzle/discipline, across ALL
    // sessions (a session is one discipline, so this aggregates session solve
    // counts grouped by each session's discipline).
    renderDisciplinePie() {
        const disciplineColors = {
            '3x3': '#4a9eff', '2x2': '#22c55e', '4x4': '#f59e0b', '5x5': '#ef4444',
            '6x6': '#a855f7', '7x7': '#ec4899', 'pyraminx': '#14b8a6',
            'skewb': '#eab308', 'megaminx': '#f97316',
            '3x3oh': '#38bdf8', '3x3bld': '#64748b', 'sq1': '#d946ef', 'clock': '#84cc16'
        };

        const counts = {};
        for (const key of Object.keys(this.sessions)) {
            const session = this.sessions[key];
            const disc = session.discipline || '3x3';
            counts[disc] = (counts[disc] || 0) + (session.solves ? session.solves.length : 0);
        }

        const entries = Object.entries(counts).map(([disc, count]) => ({
            label: ScrambleGenerator.getLabel(disc).replace(' Cube', ''),
            value: count,
            color: disciplineColors[disc] || '#8899aa'
        }));

        const block = document.getElementById('disciplinePieBlock');
        const hasMultiple = entries.filter(e => e.value > 0).length > 0;
        if (block) block.style.display = hasMultiple ? '' : 'none';

        this._renderPieChart('disciplinePieCanvas', 'disciplinePieLegend', 'disciplinePieChart', entries);
    }

    // How many solves of the session fall into each
    // subsession (reusing each subsession's own color), plus a remainder
    // slice for solves that aren't tagged into any subsession at all.
    renderSubsessionPie() {
        const session = this._statSession();
        const subsessions = session?.subsessions || [];
        const block = document.getElementById('subsessionPieBlock');
        if (!block) return;

        if (subsessions.length === 0) {
            block.style.display = 'none';
            return;
        }
        block.style.display = '';

        const t = (isRu())
            ? window.translations?.ru : window.translations?.en;

        const known = new Set((session.solves || []).map(s => s.id)); // without the deleted ones
        const taggedIds = new Set(subsessions.flatMap(ss => ss.solveIds));
        const entries = subsessions.map(ss => ({
            label: ss.name,
            value: ss.solveIds.filter(id => known.has(id)).length,
            color: ss.color
        }));

        const untagged = (session.solves || []).filter(s => !taggedIds.has(s.id)).length;
        entries.push({
            label: t?.pieRegularSolves || 'Regular',
            value: untagged,
            color: '#5b6478'
        });

        this._renderPieChart('subsessionPieCanvas', 'subsessionPieLegend', 'subsessionPieChart', entries);
    }

    renderTrend() {
        const validSolves = this._statSolves.filter(s => !s.dnf).map(s => s.time + (s.penalty || 0));
        const arrowEl   = document.getElementById('trendArrow');
        const percentEl = document.getElementById('trendPercent');
        const labelEl   = document.getElementById('trendLabel');
        const firstEl   = document.getElementById('trendFirst');
        const lastEl    = document.getElementById('trendLast');
        const firstLblEl = document.querySelector('.trend-compare-item:first-child .trend-compare-label');
        const lastLblEl  = document.querySelector('.trend-compare-item:last-child .trend-compare-label');

        const t = (isRu())
            ? window.translations?.ru : window.translations?.en;

        if (!arrowEl) return;

        const n = Math.max(10, Math.min(50, Math.floor(validSolves.length / 2)));
        if (firstLblEl) firstLblEl.textContent = t?.trendFirst?.replace('{n}', n) || `First ${n} avg`;
        if (lastLblEl)  lastLblEl.textContent  = t?.trendLast?.replace('{n}', n)  || `Last ${n} avg`;

        if (validSolves.length < 20) {
            arrowEl.textContent = '→';
            arrowEl.className = 'trend-arrow flat';
            percentEl.textContent = '—';
            percentEl.className = 'trend-percent flat';
            const need = 20 - validSolves.length;
            labelEl.textContent = t?.trendNeedMore?.replace('{n}', need) || `Need ${need} more solves`;
            firstEl.textContent = '—';
            lastEl.textContent  = '—';
            return;
        }

        const recentTimes = validSolves.slice(0, n);
        const olderTimes  = validSolves.slice(validSolves.length - n);

        const avgRecent = recentTimes.reduce((a, b) => a + b, 0) / recentTimes.length;
        const avgOlder  = olderTimes.reduce((a, b) => a + b, 0) / olderTimes.length;

        const diff   = avgOlder - avgRecent;
        const pct    = Math.abs(diff / avgOlder * 100);
        const pctStr = pct.toFixed(1) + '%';

        firstEl.textContent = this.formatTime(avgOlder);
        lastEl.textContent  = this.formatTime(avgRecent);

        if (pct < 0.5) {
            arrowEl.textContent = '→';
            arrowEl.className = 'trend-arrow flat';
            percentEl.textContent = '~0%';
            percentEl.className = 'trend-percent flat';
            labelEl.textContent = t?.trendStable || 'Stable pace';
        } else if (diff > 0) {
            arrowEl.textContent = '↑';
            arrowEl.className = 'trend-arrow up';
            percentEl.textContent = `−${pctStr}`;
            percentEl.className = 'trend-percent up';
            labelEl.textContent = `${pctStr} ${t?.trendFaster || 'faster vs earlier'} ${n}`;
        } else {
            arrowEl.textContent = '↓';
            arrowEl.className = 'trend-arrow down';
            percentEl.textContent = `+${pctStr}`;
            percentEl.className = 'trend-percent down';
            labelEl.textContent = `${pctStr} ${t?.trendSlower || 'slower vs earlier'} ${n}`;
        }
    }

    renderHeatmap() {
        const ctx = document.getElementById('heatmapCanvas');
        if (!ctx) return;

        if (window.heatmapChart && typeof window.heatmapChart.destroy === 'function') {
            window.heatmapChart.destroy();
        }

        const settings = window.settingsManager ? window.settingsManager.settings : {};
        const offset   = settings.timeOffset || 0;
        const clockFmt = settings.clockFormat || '24';

        // Build hourly buckets
        const hourBuckets = Array.from({ length: 24 }, () => ({ sum: 0, count: 0 }));

        this._statSolves.forEach(s => {
            if (s.dnf || !s.timestamp) return;
            const d = new Date(s.timestamp + offset * 3600000);
            const h = d.getHours();
            hourBuckets[h].sum   += s.time + (s.penalty || 0);
            hourBuckets[h].count += 1;
        });

        const avgs   = hourBuckets.map(b => b.count >= 1 ? b.sum / b.count : null);
        const counts = hourBuckets.map(b => b.count);

        // Only show hours that have data, min 0..23 range labels
        const labels = Array.from({ length: 24 }, (_, h) => {
            if (clockFmt === '12') {
                const h12 = h % 12 || 12;
                return h === 0 ? '12 AM' : h === 12 ? '12 PM' : h < 12 ? `${h12} AM` : `${h12} PM`;
            }
            return String(h).padStart(2, '0') + ':00';
        });

        // Colour bars by avg time: green = fastest, red = slowest
        const validAvgs = avgs.filter(v => v !== null);
        const minAvg = validAvgs.length ? Math.min(...validAvgs) : 1;
        const maxAvg = validAvgs.length ? Math.max(...validAvgs) : 1;

        const barColors = avgs.map(v => {
            if (v === null) return 'rgba(255,255,255,0.04)';
            const t = maxAvg === minAvg ? 0.5 : (v - minAvg) / (maxAvg - minAvg);
            // green (#4ade80) → yellow (#fbbf24) → red (#f87171)
            const r = t < 0.5 ? Math.round(74 + (251 - 74) * t * 2)   : Math.round(251 + (248 - 251) * (t - 0.5) * 2);
            const g = t < 0.5 ? Math.round(222 + (191 - 222) * t * 2) : Math.round(191 + (113 - 191) * (t - 0.5) * 2);
            const b = t < 0.5 ? Math.round(128 + (36 - 128) * t * 2)  : Math.round(36 + (113 - 36) * (t - 0.5) * 2);
            return `rgba(${r},${g},${b},0.85)`;
        });

        const isLight  = document.body.classList.contains('light-theme');
        const tickClr  = isLight ? '#6b7280' : '#a8b4c8';
        const gridClr  = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
        const fmt      = this; // for formatTime in tooltip

        window.heatmapChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: tr('averages'),
                    data: avgs,
                    backgroundColor: barColors,
                    borderColor: barColors,
                    borderWidth: 0,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        titleFont: { family: 'Manrope', size: 12 },
                        bodyFont:  { family: 'Manrope', size: 12 },
                        callbacks: {
                            title: (items) => labels[items[0].dataIndex],
                            label: (item) => {
                                const idx = item.dataIndex;
                                if (avgs[idx] === null) return tr('noSolves');
                                return `${tr('averageShort')}: ${fmt.formatTime(avgs[idx])}  ·  ${tr('solvesCount', { n: counts[idx] })}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            font: { family: 'Manrope', size: 9 },
                            color: tickClr,
                            maxRotation: 45,
                            minRotation: 0,
                            autoSkip: true,
                            maxTicksLimit: 12
                        },
                        grid: { display: false }
                    },
                    y: {
                        ticks: {
                            font: { family: 'Manrope', size: 10 },
                            color: tickClr,
                            callback: (v) => fmt.formatTime(v)
                        },
                        grid: { color: gridClr }
                    }
                }
            }
        });

        // Update hint
        const hint = document.getElementById('heatmapHint');
        if (hint) {
            const t = (isRu())
                ? window.translations?.ru : window.translations?.en;
            const best = avgs.reduce((bestH, v, h) => v !== null && (bestH === -1 || v < avgs[bestH]) ? h : bestH, -1);
            if (best !== -1) {
                const bestLabel = t?.heatmapBestHour || 'Best hour';
                hint.textContent = `${bestLabel}: ${labels[best]} (${fmt.formatTime(avgs[best])})`;
            } else {
                hint.textContent = t?.heatmapHint || 'Shows your average solve time by hour of day';
            }
        }
    }

    drawChart() {
        const canvas = document.getElementById('progressChart');
        const ctx = canvas.getContext('2d');

        // Set canvas size
        canvas.width = canvas.offsetWidth * 2;
        canvas.height = canvas.offsetHeight * 2;
        ctx.scale(2, 2);

        const width = canvas.offsetWidth;
        const height = canvas.offsetHeight;

        // Clear canvas
        ctx.clearRect(0, 0, width, height);

        // Get valid solves (reverse to show oldest first)
        const validSolves = this.solves
            .slice()
            .reverse()
            .filter(s => !s.dnf)
            .map(s => s.time + (s.penalty || 0));

        if (validSolves.length < 2) {
            // Not enough data to draw
            ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-muted');
            ctx.font = '600 14px Manrope, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(tr('notEnoughData'), width / 2, height / 2);
            return;
        }

        const max = Math.max(...validSolves);
        const min = Math.min(...validSolves);
        const range = max - min || 1; // Prevent division by zero

        // Draw grid lines
        ctx.strokeStyle = 'rgba(74, 158, 255, 0.1)';
        ctx.lineWidth = 1;

        for (let i = 0; i <= 4; i++) {
            const y = (height / 4) * i;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }

        // Draw line chart; yellow is not seen on a light background
        const colour = document.body.classList.contains('light-theme') ? '#d97706' : '#fbbf24';
        ctx.strokeStyle = colour;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.beginPath();
        validSolves.forEach((value, index) => {
            const x = (width / (validSolves.length - 1)) * index;
            const y = height - ((value - min) / range) * height * 0.8 - height * 0.1;

            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.stroke();

        // Draw points
        ctx.fillStyle = colour;
        validSolves.forEach((value, index) => {
            const x = (width / (validSolves.length - 1)) * index;
            const y = height - ((value - min) / range) * height * 0.8 - height * 0.1;

            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
        });
    }
});
