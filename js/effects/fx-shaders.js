/* ============================================================
   Next Cube Pro -- effects painted by the graphics card

   One WebGL canvas for all of them: a picture is painted there and copied
   to the canvas of the effect. p -- the point measured in digit heights
   from the centre of the digits, W -- width of the digits in heights.
   ============================================================ */
(function () {
    const HEAD = `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        uniform vec2 R, C; uniform float D, W, T, P;
        float hash(vec2 v){ v = fract(v * vec2(123.34, 345.45)); v += dot(v, v + 34.345); return fract(v.x * v.y); }
        float noise(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 v){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(v); v = mat2(1.6, 1.2, -1.2, 1.6) * v; a *= .5; } return s; }
        // How bright the picture is = how solid it is
        void light(vec3 c){ c = clamp(c, 0., 1.); gl_FragColor = vec4(c, max(c.r, max(c.g, c.b))); }
        void solid(vec3 c){ gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }
    `;

    const SHADERS = {
        nova: `void main(){ vec2 p = (gl_FragCoord.xy - C) / D; float r = length(p), a = atan(p.y, p.x), k = 1. - P;
            float core = exp(-r * r / (.15 + P * 5.)) * k * k * 1.7;
            vec2 d = p / (r + .001); float rays = pow(noise(d * 5. + 9. + P) * noise(d * 13. - 4.), 1.5) * exp(-r * .28) * k * 3.2 * smoothstep(0., .1, P);
            float R1 = pow(P, .55) * 9.; float ring = exp(-abs(r - R1) * (4. - P * 2.5)) * k * 1.3;
            float dust = fbm(p * 1.3 - normalize(p + .001) * P * 5.) * smoothstep(R1, R1 * .35, r) * k;
            vec3 c = vec3(1., .96, .86) * core + mix(vec3(1., .72, .3), vec3(.55, .5, 1.), clamp(r / 5., 0., 1.)) * rays
                + mix(vec3(.5, .85, 1.), vec3(1., .4, .75), P) * ring + mix(vec3(1., .45, .2), vec3(.45, .2, .95), clamp(r / R1, 0., 1.)) * dust * dust * 2.2;
            light(c); }`,

        fire: `void main(){ vec2 p = (gl_FragCoord.xy - C) / D; float side = max(abs(p.x) - W * .42, 0.);
            float n = fbm(vec2(p.x * 2.1, p.y * 1.5 - T * 1.7)); float n2 = fbm(vec2(p.x * 4.2 + 7., p.y * 2.6 - T * 2.9));
            float y = p.y + .62; float f = n * 1.25 + n2 * .55 - .43 - y * .36 - side * 1.5; f *= smoothstep(-.35, .12, y); f = clamp(f * 2., 0., 1.);
            light(vec3(1.35 * f, .95 * f * f, .42 * f * f * f * f)); }`,

        ice: `void main(){ vec2 p = (gl_FragCoord.xy - C) / D; vec2 q = p / vec2(W * .5 + .75, 1.15);
            float n = fbm(p * 1.4 + vec2(T * .22, sin(T * .2))); n = fbm(p * 1.1 + n * 1.6 - vec2(T * .1, 0.));
            float edge = smoothstep(1.15, .25, length(q)); float low = smoothstep(.9, -1., p.y);
            float f = pow(n, 1.7) * edge * (1.1 + low); float vein = pow(1. - abs(fbm(p * 2.3 + 5.) * 2. - 1.), 14.) * edge * .5;
            light(vec3(.42, .78, 1.) * f * 1.25 + vec3(.8, .95, 1.) * vein); }`,

        hole: `void main(){ vec2 p = (gl_FragCoord.xy - C) / D; p.y += p.x * .1; vec2 q = p / (W * .3 + .35); float r = length(q);
            vec2 d = vec2(q.x, q.y * 3.4); float rd = length(d), a = atan(d.y, d.x);
            float s = a + 1.5 / max(rd, .2) - T * .5; float swirl = fbm(vec2(cos(s), sin(s)) * 2.4 + rd * 3.5) * .8 + .45;
            float disk = smoothstep(.72, 1.02, rd) * exp(-(rd - 1.) * 1.55) * swirl * (1. + .55 * sin(a + 2.6));
            float hole = smoothstep(.6, .54, r); if (q.y > 0.) disk *= 1. - hole;
            float lens = exp(-abs(r - .63) * 15.) * (.7 + .3 * swirl); float halo = exp(-r * 1.5) * .22;
            vec3 c = mix(vec3(1., .42, .1), vec3(1., .9, .68), clamp(disk, 0., 1.)) * disk * 1.35 + vec3(1., .74, .42) * lens * (1. - hole * .8) + vec3(.5, .24, .9) * halo * (1. - hole);
            c = clamp(c, 0., 1.); gl_FragColor = vec4(c, max(max(c.r, c.g), hole * .92)); }`,

        aurora: `void main(){ vec2 p = (gl_FragCoord.xy - C) / D; vec3 c = vec3(0.);
            for (int i = 0; i < 4; i++) { float k = float(i); float base = -.75 + k * .28 + .3 * sin(p.x * (.75 + k * .2) + T * (.35 + k * .07) + k * 1.7) + .16 * sin(p.x * 1.9 - T * .5 + k);
                float y = p.y - base; float rays = .4 + .75 * noise(vec2(p.x * (7. + k * 2.) + T * .5, T * .35 + k * 9.));
                float curtain = smoothstep(-.07, .05, y) * exp(-max(y, 0.) * 1.7) * rays;
                c += mix(vec3(.1, 1., .55), mix(vec3(.15, .65, 1.), vec3(.75, .25, 1.), k / 3.), clamp(y * 1.1 + k * .12, 0., 1.)) * curtain * .55; }
            float edge = smoothstep(W * .5 + 1.4, W * .5 - .1, abs(p.x)); light(c * edge); }`,

        galaxy: `void main(){ vec2 p = (gl_FragCoord.xy - C) / D; p = mat2(.96, .28, -.28, .96) * p; p.y *= 2.1; p /= W * .32 + .32; float r = length(p), a = atan(p.y, p.x);
            float turn = a + log(r + .08) * 2.7 + T * .28; float arms = pow(.5 + .5 * cos(turn * 2.), 2.2);
            vec2 q = vec2(cos(turn), sin(turn)) * r; float dust = fbm(q * 3.2 + 4.);
            float b = arms * exp(-r * 1.25) * (dust * 1.9); float core = exp(-r * r * 9.) * 1.2;
            vec2 g = q * 22.; float s = hash(floor(g)); float star = step(.93, s) * smoothstep(.42, .0, length(fract(g) - .5)) * exp(-r * .85) * (.6 + .4 * sin(T * 3. + s * 90.));
            light(mix(vec3(1., .62, .85), vec3(.35, .5, 1.), clamp(r * 1.1, 0., 1.)) * b * 1.7 + vec3(1., .86, .66) * core + vec3(.9, .95, 1.) * star); }`,

        portal: `void main(){ vec2 p = (gl_FragCoord.xy - C) / D; vec2 q = p / vec2(W * .5 + .55, 1.35); float r = length(q), a = atan(q.y, q.x);
            float open = smoothstep(0., .28, P) * (1. + .5 * smoothstep(.6, 1., P)); float k = 1. - smoothstep(.62, 1., P);
            float s = r * 1.6 - T * 2.6; vec2 d = vec2(cos(a + s), sin(a + s)); float n = fbm(d * 1.7 + r * 2. - T); float n2 = fbm(d * 3.4 + r * 5. + 9.);
            float ring = exp(-abs(r - open + (n - .5) * .3) * 9.) * 1.6 + exp(-abs(r - open) * 3.) * n2 * .9;
            float inside = smoothstep(open, open * .2, r) * n * .5;
            light((mix(vec3(.55, .2, 1.), vec3(.15, .85, 1.), n * 1.4 - .2) * ring + vec3(.35, .12, .8) * inside + vec3(1.) * pow(ring, 4.) * .12) * k); }`,

        gradient: `void main(){ vec2 u = gl_FragCoord.xy / R; float t = T * .16;
            float a = .5 + .5 * sin(u.x * 2.2 + t * 2. + sin(u.y * 2. + t)), b = .5 + .5 * sin(u.y * 2.6 - t * 1.6 + cos(u.x * 2.4 - t));
            solid(mix(mix(vec3(.06, .09, .26), vec3(.3, .1, .42), a), mix(vec3(.03, .3, .42), vec3(.1, .12, .4), a), b)); }`,

        nebula: `void main(){ vec2 p = (gl_FragCoord.xy - C) / R.y; vec2 q = p * 1.7; q += vec2(sin(T * .05), cos(T * .04)) * .5;
            float n = fbm(q + fbm(q * 1.3 + T * .03) * 1.6); float m = fbm(q * 1.5 - 7.);
            solid(vec3(.015, .02, .05) + vec3(.32, .1, .5) * pow(n, 2.6) * 1.7 + vec3(.05, .3, .55) * pow(m, 3.) * 1.5); }`,

        plasma: `void main(){ vec2 p = (gl_FragCoord.xy - C) / R.y * 2.; float t = T * .22; vec2 q = vec2(fbm(p + t), fbm(p - t + 5.));
            vec2 r = vec2(fbm(p + q * 2.2 + vec2(1.7, 9.2) + t * .6), fbm(p + q * 2.2 + vec2(8.3, 2.8) - t * .5)); float f = fbm(p + r * 2.4);
            vec3 c = mix(vec3(.05, .03, .22), vec3(.75, .08, .5), clamp(f * f * 2.6, 0., 1.)); c = mix(c, vec3(.05, .55, .85), clamp(q.x * q.x * 1.5, 0., 1.) * .75); c = mix(c, vec3(1., .5, .2), pow(clamp(r.y, 0., 1.), 4.) * 1.6);
            solid(c * (.28 + f * .7)); }`,

        ocean: `float web(vec2 v, float t){ v += vec2(sin(v.y * 1.3 + t), cos(v.x * 1.2 - t)) * .35; return pow(1. - abs(noise(v + t * .3) * 2. - 1.), 9.); }
            void main(){ vec2 p = (gl_FragCoord.xy - C) / R.y * 5.; float t = T * .5, deep = gl_FragCoord.y / R.y;
            float w = web(p, t) + web(p * 1.35 + 4., t * 1.1) * .8 + web(p * .7 - 9., t * .8) * .7;
            float beam = pow(noise(vec2(p.x * .9 + (deep - 1.) * 1.6 + t * .15, t * .2)), 3.) * deep;
            solid(mix(vec3(.0, .04, .13), vec3(.02, .3, .46), deep) + vec3(.25, .85, .95) * w * (.1 + deep * .28) + vec3(.4, .85, 1.) * beam * .5); }`,

        tunnel: `vec3 sticker(float h){ if (h < .17) return vec3(.95); if (h < .34) return vec3(1., .82, .05); if (h < .5) return vec3(.9, .1, .12); if (h < .67) return vec3(1., .45, .05); if (h < .84) return vec3(.05, .35, .95); return vec3(.05, .68, .28); }
            void main(){ vec2 p = (gl_FragCoord.xy - C) / R.y * 2.; float turn = sin(T * .13) * .6; p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
            vec2 b = abs(p); float r = max(b.x, b.y); float side = b.x > b.y ? (p.x > 0. ? 0. : 1.) : (p.y > 0. ? 2. : 3.); float along = (b.x > b.y ? p.y : p.x) / max(r, .001);
            vec2 g = vec2((along * .5 + .5) * 3., 1.1 / max(r, .02) + T * 1.1); vec2 id = floor(g), f = abs(fract(g) - .5);
            float blur = .02 + .05 / max(r * 3., .3); float tile = smoothstep(.45, .45 - blur, max(f.x, f.y)); float h = hash(vec2(id.x + side * 5., mod(id.y, 97.)));
            float gap = smoothstep(.04, .0, abs(fract(g.y / 3.) - .5) - .46); float fog = smoothstep(.12, 1.15, r);
            solid(sticker(h) * tile * fog * .62 * (1. - gap * .5) + vec3(.02, .025, .05)); }`
    };

    const FxShaders = {
        programs: new Map(),

        _start() {
            if (this.gl || this.broken) return !!this.gl;
            this.canvas ||= document.createElement('canvas');
            const gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
            if (!gl) { this.broken = true; return false; }
            if (!this.watched) {
                this.watched = true;
                this.canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.gl = null; this.broken = true; this.programs.clear(); });
                this.canvas.addEventListener('webglcontextrestored', () => { this.broken = false; });
            }
            this.gl = gl;
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
            return true;
        },

        _program(name) {
            if (this.programs.has(name)) return this.programs.get(name);
            const gl = this.gl, program = gl.createProgram();
            for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'], [gl.FRAGMENT_SHADER, HEAD + SHADERS[name]]]) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, source);
                gl.compileShader(shader);
                if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(`Effect ${name}:`, gl.getShaderInfoLog(shader));
                gl.attachShader(program, shader);
            }
            gl.bindAttribLocation(program, 0, 'a');
            gl.linkProgram(program);
            const entry = { program, at: Object.fromEntries(['R', 'C', 'D', 'W', 'T', 'P'].map(key => [key, gl.getUniformLocation(program, key)])) };
            this.programs.set(name, entry);
            return entry;
        },

        names: Object.keys(SHADERS),

        // detail: size of the painted picture compared to the shown one
        draw(f, name, alpha, detail) {
            if (!this._start()) return;
            const gl = this.gl, { program, at } = this._program(name);
            const w = Math.max(2, Math.round(f.w * detail)), h = Math.max(2, Math.round(f.h * detail));
            // Two pixels more than needed: otherwise the picture before this one shines through at the edges
            if (this.canvas.width < w + 2) this.canvas.width = w + 2;
            if (this.canvas.height < h + 2) this.canvas.height = h + 2;
            gl.viewport(0, 0, w + 2, h + 2);
            gl.useProgram(program);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
            gl.uniform2f(at.R, w, h);
            gl.uniform2f(at.C, f.x * detail, (f.h - f.y) * detail);
            gl.uniform1f(at.D, f.dh * detail);
            gl.uniform1f(at.W, f.dw / f.dh);
            gl.uniform1f(at.T, f.t);
            gl.uniform1f(at.P, f.p);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            f.c.globalAlpha = Math.min(1, alpha);
            f.c.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, f.w, f.h);
            f.c.globalAlpha = 1;
        }
    };
    window.FxShaders = FxShaders;
})();
