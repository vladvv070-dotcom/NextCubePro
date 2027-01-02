/* ============================================================
   Next Cube Pro -- painting of timer skins

   The timer, the shop and the workshop use the same code, so a preview
   shows exactly what the timer will look like. Three kinds of skins:
     clip, texture, glow -- plain CSS on the digits (css/skins.css);
     chars -- a copy of the digits, one element per character;
     gl    -- a canvas over the digits (liquid metal, fluid gradient).
   ============================================================ */
(function () {
    const CHARACTER_SKINS = new Set(['neon-sign', 'corgo-bounce']);

    // Calls back when the digits have to be measured again: another text, size, font or theme.
    const bodyWatchers = new Set();
    new MutationObserver(() => bodyWatchers.forEach(run => run()))
        .observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-font', 'data-layout'] });
    document.fonts?.addEventListener?.('loadingdone', () => bodyWatchers.forEach(run => run()));

    function watchDigits(source, run) {
        const size = new ResizeObserver(run);
        const text = new MutationObserver(run);
        size.observe(source);
        text.observe(source, { childList: true, characterData: true, subtree: true });
        bodyWatchers.add(run);
        return () => {
            size.disconnect();
            text.disconnect();
            bodyWatchers.delete(run);
        };
    }

    // Puts a canvas over the digits, with a margin so that nothing is cut off.
    function placeCanvas(canvas, source) {
        const margin = Math.ceil(parseFloat(getComputedStyle(source).fontSize) * 0.16);
        const width = Math.max(1, source.offsetWidth + margin * 2);
        const height = Math.max(1, source.offsetHeight + margin * 2);
        canvas.style.left = `${source.offsetLeft - margin}px`;
        canvas.style.top = `${source.offsetTop - margin}px`;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        return { width, height, margin, ratio: Math.min(window.devicePixelRatio || 1, 2) };
    }

    // White digits on an empty canvas, at the very place where the browser draws them.
    function drawMask(mask, source, box) {
        mask.width = Math.round(box.width * box.ratio);
        mask.height = Math.round(box.height * box.ratio);
        const ctx = mask.getContext('2d');
        const style = getComputedStyle(source);
        const text = source.textContent.trim();
        const spacing = parseFloat(style.letterSpacing) || 0;
        ctx.setTransform(box.ratio, 0, 0, box.ratio, 0, 0);
        ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        ctx.fillStyle = '#fff';
        ctx.textBaseline = 'alphabetic';
        const metrics = ctx.measureText('0');
        const ascent = metrics.fontBoundingBoxAscent, descent = metrics.fontBoundingBoxDescent;
        const baseline = (box.height - ascent - descent) / 2 + ascent;
        if ('letterSpacing' in ctx) {
            ctx.letterSpacing = `${spacing}px`;
            ctx.fillText(text, (box.width - ctx.measureText(text).width) / 2, baseline);
            return;
        }
        // Older Safari: letter by letter
        const widths = Array.from(text, char => ctx.measureText(char).width + spacing);
        let x = (box.width - widths.reduce((sum, width) => sum + width, 0)) / 2;
        Array.from(text).forEach((char, index) => {
            ctx.fillText(char, x, baseline);
            x += widths[index];
        });
    }

    const isShown = element => !element.checkVisibility || element.checkVisibility({ opacityProperty: true, visibilityProperty: true });

    window.SkinCanvas = { watchDigits, placeCanvas, drawMask, isShown };

    // ── One element per character ──

    function charsMarkup(id, text) {
        const chars = Array.from(text);
        return chars.map((char, index) => {
            let flicker = '';
            if (id === 'neon-sign' && index === 0) flicker = ' slow-flicker';
            if (id === 'neon-sign' && index === Math.max(0, chars.length - 3)) flicker = ' fast-flicker';
            return `<span class="skin-char${flicker}" data-char="${escapeHtml(char)}" style="--char-index:${index}">${escapeHtml(char)}</span>`;
        }).join('');
    }

    // ── The timer itself ──

    const TimerSkin = {
        display: null,
        skin: null,
        options: {},
        stamp: '',
        chars: null,

        // skin: an entry of the catalog or null; options: { gradient, metal }
        apply(display, skin, options = {}) {
            if (!display) return;
            if (!this.display) this._watch(display);
            const stamp = JSON.stringify([skin?.id || null, options]);
            if (stamp === this.stamp) return;
            this.stamp = stamp;
            const previous = this.skin;
            this.skin = skin || null;
            this.options = options;
            if (previous?.id !== this.skin?.id) this._clear(previous);
            display.style.setProperty('--skin-gradient', options.gradient || 'none');
            display.style.setProperty('--skin-image', skin?.asset ? `url("${skin.asset}")` : 'none');
            if (skin?.id === 'legendary-metal-fx') {
                display.style.setProperty('--skin-gradient', LegendaryMetalFx.gradient(options.metal));
                LegendaryMetalFx.attach(display, options.metal, { timer: true });
            }
            if (skin?.id === 'fluid-gradient') FluidSkin.attach(display);
            this.sync();
        },

        _watch(display) {
            this.display = display;
            const sync = new MutationObserver(() => this.sync());
            const states = { attributes: true, attributeFilter: ['class'] };
            sync.observe(display, states);
            sync.observe(display.closest('.timer-container'), states);
            watchDigits(display, () => this._drawChars());
            display.closest('.timer-container').addEventListener('pointermove', event => {
                if (this.skin?.id === 'holographic-foil') TimerSkin.shine(display, event);
            }, { passive: true });
        },

        _clear(skin) {
            this.chars?.remove();
            this.chars = null;
            if (skin?.id === 'legendary-metal-fx') LegendaryMetalFx.detach(this.display);
            if (skin?.id === 'fluid-gradient') FluidSkin.detach(this.display);
        },

        // Orange (hold), green (ready) and the inspection count are signals:
        // while they are on, the digits are always the ordinary ones.
        sync() {
            const { display, skin } = this;
            const signal = display.classList.contains('inspection-countdown')
                || display.closest('.timer-container').matches('.holding, .ready');
            const id = skin && !signal ? skin.id : '';
            if ((display.dataset.skin || '') === id) return;
            if (id) {
                display.dataset.skin = id;
                display.dataset.paint = skin.paint;
            } else {
                delete display.dataset.skin;
                delete display.dataset.paint;
            }
            this._drawChars();
        },

        _drawChars() {
            const { display, skin } = this;
            if (!skin || !CHARACTER_SKINS.has(skin.id) || !display.dataset.skin) return;
            if (!this.chars) {
                this.chars = document.createElement('div');
                this.chars.className = 'skin-digits skin-overlay';
                this.chars.dataset.skin = skin.id;
                this.chars.dataset.paint = 'chars';
                this.chars.setAttribute('aria-hidden', 'true');
                display.after(this.chars);
            }
            const style = getComputedStyle(display);
            Object.assign(this.chars.style, {
                left: `${display.offsetLeft}px`, top: `${display.offsetTop}px`,
                width: `${display.offsetWidth}px`, height: `${display.offsetHeight}px`,
                fontFamily: style.fontFamily, fontSize: style.fontSize, fontWeight: style.fontWeight,
                letterSpacing: style.letterSpacing, lineHeight: style.lineHeight
            });
            // While the timer runs only the changed digits are touched,
            // otherwise the animation would begin again on every frame.
            const text = display.textContent.trim(), chars = Array.from(text);
            if (this.chars.children.length !== chars.length) {
                this.chars.innerHTML = charsMarkup(skin.id, text);
                return;
            }
            chars.forEach((char, index) => {
                const node = this.chars.children[index];
                if (node.dataset.char === char) return;
                node.dataset.char = char;
                node.textContent = char;
            });
        },

        // The highlight of the foil follows the pointer
        shine(element, event) {
            const box = element.getBoundingClientRect();
            if (!box.width || !box.height) return;
            const part = value => `${Math.max(0, Math.min(100, value * 100))}%`;
            element.style.setProperty('--holo-x', part((event.clientX - box.left) / box.width));
            element.style.setProperty('--holo-y', part((event.clientY - box.top) / box.height));
        }
    };

    // ── Previews ──

    const SkinPreview = {
        // options: { text, gradient, metal }
        markup(skin, { text = '12.34', gradient = '', metal = null } = {}) {
            if (skin.kind === 'cube') return CubeSkins.markup(skin);
            const isMetal = skin.id === 'legendary-metal-fx';
            const style = [];
            if (skin.asset) style.push(`--skin-image:url('${skin.asset}')`);
            if (isMetal) style.push(`--skin-gradient:${LegendaryMetalFx.gradient(metal)}`);
            else if (gradient) style.push(`--skin-gradient:${gradient}`);
            const content = CHARACTER_SKINS.has(skin.id) ? charsMarkup(skin.id, text) : escapeHtml(text);
            const data = isMetal ? ` data-metal="${escapeHtml(JSON.stringify(metal))}"` : '';
            return `<span class="skin-demo"><span class="skin-digits" data-skin="${skin.id}" data-paint="${skin.paint}" style="${escapeHtml(style.join(';'))}"${data}>${content}</span></span>`;
        },
        // Previews drawn on a canvas; they stop by themselves once removed from the page.
        start(host) {
            CubeSkins.start(host);
            host?.querySelectorAll('.skin-digits[data-paint="gl"]').forEach(digits => {
                if (digits.dataset.metal) LegendaryMetalFx.attach(digits, JSON.parse(digits.dataset.metal));
                else FluidSkin.attach(digits);
            });
        }
    };

    // ── Fluid gradient: a flow map moved by the pointer (OGL library) ──

    const FluidSkin = {
        views: new Map(),
        vertex: 'attribute vec2 uv; attribute vec2 position; varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,0,1); }',
        fragment: `precision highp float; varying vec2 vUv;
            uniform sampler2D tImage; uniform sampler2D tFlow; uniform sampler2D tMask; uniform float uTime; uniform vec2 uCover;
            void main(){
                float alpha=texture2D(tMask,vUv).a; if(alpha<.004) discard;
                vec2 flow=texture2D(tFlow,vUv).xy;
                vec2 drift=vec2(sin(uTime*.31)+sin(uTime*.17+vUv.y*4.),cos(uTime*.23)+sin(uTime*.29+vUv.x*5.))*.045;
                vec2 uv=(vUv-.5)*uCover*.8+.5+drift;
                vec3 color=vec3(texture2D(tImage,uv-flow*.18).r,texture2D(tImage,uv-flow*.15).g,texture2D(tImage,uv-flow*.14).b);
                color=pow(color,vec3(.62))*1.12+.07;
                gl_FragColor=vec4(min(color,1.)*alpha,alpha);
            }`,

        // The WebGL library is only needed for this one skin, so it is loaded
        // the first time the skin is shown.
        _loadLibrary() {
            return this.library ||= new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = 'vendor/ogl.min.js';
                script.onload = resolve;
                script.onerror = () => { this.library = null; reject(new Error('ogl.min.js did not load')); };
                document.head.appendChild(script);
            });
        },

        attach(source) {
            if (this.views.has(source)) return;
            this.views.set(source, null); // on its way
            this._loadLibrary().then(() => {
                if (!this.views.has(source)) return; // taken off meanwhile
                if (!source.isConnected) { this.views.delete(source); return; }
                this.views.set(source, this._create(source));
            }).catch(error => {
                this.views.delete(source);
                console.warn('Fluid skin:', error.message);
            });
        },

        detach(source) {
            this.views.get(source)?.stop();
            this.views.delete(source);
        },

        _create(source) {
            const { Renderer, Vec2, Geometry, Texture, Program, Mesh, Flowmap } = window.ogl;
            const host = source.parentElement;
            const pointerArea = source.closest('.timer-container, .skin-stage') || host;
            const renderer = new Renderer({ dpr: Math.min(window.devicePixelRatio || 1, Economy.on ? 1 : 2), alpha: true, premultipliedAlpha: true });
            const gl = renderer.gl, canvas = gl.canvas, mask = document.createElement('canvas');
            canvas.className = 'skin-canvas skin-overlay';
            canvas.setAttribute('aria-hidden', 'true');
            host.appendChild(canvas);

            const mouse = new Vec2(-1), velocity = new Vec2(), last = { x: 0, y: 0, at: 0 };
            const flowmap = new Flowmap(gl, { falloff: 0.3, dissipation: 0.92, alpha: 0.5 });
            const picture = new Texture(gl, { generateMipmaps: false });
            const maskTexture = new Texture(gl, { generateMipmaps: false });
            const image = new Image();
            image.onload = () => { picture.image = image; host.classList.add('skin-live'); };
            image.src = 'images/skins/fluid-hover.webp';
            const uniforms = { uTime: { value: 0 }, tImage: { value: picture }, tMask: { value: maskTexture }, tFlow: flowmap.uniform, uCover: { value: new Vec2(1, 1) } };
            const geometry = new Geometry(gl, { position: { size: 2, data: new Float32Array([-1, -1, 3, -1, -1, 3]) }, uv: { size: 2, data: new Float32Array([0, 0, 2, 0, 0, 2]) } });
            const mesh = new Mesh(gl, { geometry, program: new Program(gl, { vertex: this.vertex, fragment: this.fragment, uniforms }) });

            let dirty = true, frame = 0, odd = false;
            const unwatch = watchDigits(source, () => { dirty = true; });
            const measure = () => {
                const box = placeCanvas(canvas, source);
                renderer.setSize(box.width, box.height);
                drawMask(mask, source, box);
                maskTexture.image = mask;
                maskTexture.needsUpdate = true;
                const picAspect = 1638 / 2048, aspect = box.width / box.height;
                uniforms.uCover.value.set(Math.min(1, aspect / picAspect), Math.min(1, picAspect / aspect));
                flowmap.aspect = aspect;
                dirty = false;
            };
            const move = event => {
                const box = canvas.getBoundingClientRect(), now = performance.now();
                const x = event.clientX - box.left, y = event.clientY - box.top;
                mouse.set(x / Math.max(1, box.width), 1 - y / Math.max(1, box.height));
                if (!last.at) Object.assign(last, { x, y, at: now });
                const delta = Math.max(10.4, now - last.at);
                velocity.set((x - last.x) / delta, (y - last.y) / delta);
                velocity.needsUpdate = true;
                Object.assign(last, { x, y, at: now });
            };
            pointerArea.addEventListener('pointermove', move, { passive: true });
            const still = matchMedia('(prefers-reduced-motion: reduce)');
            const draw = now => {
                if (!source.isConnected) { this.detach(source); return; } // the shop was redrawn
                frame = requestAnimationFrame(draw);
                if (!isShown(canvas)) return;
                if (Economy.on && (odd = !odd)) return; // half of the frames
                if (dirty) measure();
                if (!velocity.needsUpdate) { mouse.set(-1); velocity.set(0); }
                velocity.needsUpdate = false;
                flowmap.mouse.copy(mouse);
                flowmap.velocity.lerp(velocity, velocity.len ? 0.15 : 0.1);
                flowmap.update();
                uniforms.uTime.value = still.matches ? 0 : now * 0.001;
                renderer.render({ scene: mesh });
            };
            frame = requestAnimationFrame(draw);
            const stop = () => {
                cancelAnimationFrame(frame);
                unwatch();
                pointerArea.removeEventListener('pointermove', move);
                host.classList.remove('skin-live');
                canvas.remove();
                gl.getExtension('WEBGL_lose_context')?.loseContext();
            };
            // The browser took the graphics away: ordinary CSS digits instead of nothing
            canvas.addEventListener('webglcontextlost', () => host.classList.remove('skin-live'));
            return { stop };
        }
    };

    window.TimerSkin = TimerSkin;
    window.SkinPreview = SkinPreview;
})();
