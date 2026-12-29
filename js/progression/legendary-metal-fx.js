/* Liquid metal shader adapted from Cintzel Ultimate Metal FX (MIT); see third-party-licenses/. */
/* One WebGL context draws every metal on the page (the timer, the slots, all presets of the
   workshop) and copies the result to small ordinary canvases: a browser allows few contexts. */
(() => {
    const vertexShader = `
        attribute vec2 position;
        varying vec2 v_uv;
        void main(){ v_uv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }
    `;
    const fragmentShader = `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        uniform float u_time; uniform vec2 u_mouse; uniform vec2 u_resolution;
        uniform float u_scale; uniform float u_complexity; uniform float u_contrast;
        uniform float u_flow_type; uniform float u_hue_shift; uniform float u_light_mode;
        uniform sampler2D u_gradient; uniform sampler2D u_mask; varying vec2 v_uv;
        mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
        vec3 hueShift(vec3 color,float hue){const vec3 k=vec3(.57735);float c=cos(hue),s=sin(hue);return color*c+cross(k,color)*s+k*dot(k,color)*(1.-c);}
        float wavePattern(vec2 p){float h=0.,amp=.5,freq=1.;mat2 r=rot(u_complexity*.5);vec2 d=vec2(1.,.5);for(int i=0;i<4;i++){h+=sin(dot(p,d)*freq+u_time)*amp;d=r*d;p*=1.4;amp*=.6;}return h;}
        float ripplePattern(vec2 p){float h=0.;vec2 p2=p;for(int i=1;i<5;i++){float fi=float(i);vec2 center=vec2(sin(u_time*.4*fi),cos(u_time*.25*fi))*3.;float dist=length(p2-center);h+=sin(dist*(5.+u_complexity)-u_time*2.5)*(.4/fi);p2=rot(.8)*p2;}return h;}
        float chaosPattern(vec2 p){float h=0.;for(float i=1.;i<4.;i++){p.x+=sin(p.y*u_complexity+u_time*.5);p.y+=cos(p.x*u_complexity+u_time*.5);h+=sin(p.x*i+p.y*i);}return h*.4;}
        float getLiquidHeight(vec2 p){if(u_flow_type<.5)return wavePattern(p);else if(u_flow_type<1.5)return ripplePattern(p);return chaosPattern(p);}
        void main(){
          float alpha=texture2D(u_mask,v_uv).a;if(alpha<.004)discard;
          vec2 p=v_uv*2.-1.;float aspect=u_resolution.x/max(1.,u_resolution.y);p.x*=aspect;
          vec2 m=u_mouse*2.-1.;m.x*=aspect;float dist=length(p-m);float force=(1.-smoothstep(0.,.5,dist))*.2;p-=(p-m)*force;
          float h=getLiquidHeight(p*u_scale);vec2 eps=vec2(.01,0.);float hx=getLiquidHeight((p+eps.xy)*u_scale)-h;float hy=getLiquidHeight((p+eps.yx)*u_scale)-h;
          vec3 normal=normalize(vec3(-hx*6.,-hy*6.,.5));vec3 lightDir=normalize(vec3(-.5,1.,1.));vec3 viewDir=vec3(0.,0.,1.);vec3 halfDir=normalize(lightDir+viewDir);
          float spec=pow(max(dot(normal,halfDir),0.),50.*max(.01,u_contrast));float angle=dot(normal.xy,vec2(1.))*.5+.5;float coord=angle+h*.05;
          vec3 col=texture2D(u_gradient,vec2(coord,.5)).rgb;if(u_hue_shift>0.)col=hueShift(col,u_hue_shift);col+=vec3(spec);col*=smoothstep(-.3,.7,h*.5+.5);
          if(u_light_mode>.5)col=mix(col,vec3(1.)-col,.15);
          col=clamp(col,0.,1.);gl_FragColor=vec4(col*alpha,alpha);
        }
    `;
    const DEFAULT_COLORS = ['#fff', '#ccc', '#999', '#555', '#000', '#555', '#fff'];
    const stillMedia = matchMedia('(prefers-reduced-motion: reduce)');

    class LegendaryMetalRenderer {
        constructor() {
            this.views = new Map();
            this.gl = null;
            this.broken = false;
            this.lost = false; // the browser took the graphics away for a while
            this.frame = 0;
            this.tick = 0;
            this.onscreen = new IntersectionObserver(entries => entries.forEach(entry => {
                const view = this.views.get(entry.target);
                if (view) view.onscreen = entry.isIntersecting;
            }));
        }

        // For browsers without WebGL and for the first moment
        gradient(config) {
            const colors = config?.colors?.length ? config.colors : DEFAULT_COLORS;
            return `linear-gradient(110deg, ${colors.join(', ')})`;
        }

        _shader(type, source) {
            const gl = this.gl, shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
            return shader;
        }

        _init() {
            if (this.gl) return true;
            if (this.broken || this.lost) return false;
            try {
                if (!this.canvas) {
                    this.canvas = document.createElement('canvas');
                    this.canvas.addEventListener('webglcontextlost', event => {
                        event.preventDefault();
                        this.gl = null;
                        this.lost = true;
                        this.views.forEach(view => {
                            view.mask.texture = view.gradientTexture = null;
                            view.dirty = view.recolor = true;
                            view.host.classList.remove('skin-live');
                        });
                    });
                    this.canvas.addEventListener('webglcontextrestored', () => {
                        this.lost = false;
                        if (this._init()) this._run();
                    });
                }
                const gl = this.gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
                if (!gl) throw new Error('WebGL is not available');
                const program = gl.createProgram();
                gl.attachShader(program, this._shader(gl.VERTEX_SHADER, vertexShader));
                gl.attachShader(program, this._shader(gl.FRAGMENT_SHADER, fragmentShader));
                gl.linkProgram(program);
                if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Shader link failed');
                gl.useProgram(program);
                gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
                gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
                const position = gl.getAttribLocation(program, 'position');
                gl.enableVertexAttribArray(position);
                gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
                this.uniforms = {};
                for (const name of ['time', 'mouse', 'resolution', 'scale', 'complexity', 'contrast', 'flow_type', 'hue_shift', 'light_mode', 'gradient', 'mask']) {
                    this.uniforms[name] = gl.getUniformLocation(program, `u_${name}`);
                }
                gl.uniform1i(this.uniforms.mask, 0);
                gl.uniform1i(this.uniforms.gradient, 1);
                gl.clearColor(0, 0, 0, 0);
                return true;
            } catch (error) {
                console.warn('Metal FX could not start:', error.message);
                this.gl = null;
                this.broken = true;
                return false;
            }
        }

        _upload(unit, texture, image, flip) {
            const gl = this.gl, target = texture || gl.createTexture();
            gl.activeTexture(unit);
            gl.bindTexture(gl.TEXTURE_2D, target);
            if (!texture) {
                for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
            }
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            return target;
        }

        // source: the element with the digits. options: { timer, smooth }
        attach(source, config, options = {}) {
            if (!source || !config) return false;
            if (this.views.has(source)) { this.update(source, config); return true; }
            if (!this._init() && !this.lost) return false;
            const host = source.parentElement, canvas = document.createElement('canvas');
            canvas.className = 'skin-canvas skin-overlay';
            canvas.setAttribute('aria-hidden', 'true');
            host.appendChild(canvas);
            const view = {
                source, host, canvas, config, ...options,
                context: canvas.getContext('2d'), mask: document.createElement('canvas'),
                gradientTexture: null, physics: null, onscreen: !!options.timer, dirty: true, recolor: true,
                order: this.views.size, mouse: { x: 0.5, y: 0.5 }, target: { x: 0.5, y: 0.5 }
            };
            view.unwatch = SkinCanvas.watchDigits(source, () => { view.dirty = true; });
            view.area = source.closest('.timer-container, .skin-stage') || host;
            view.move = event => {
                const box = canvas.getBoundingClientRect();
                if (!box.width || !box.height) return;
                view.target.x = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
                view.target.y = 1 - Math.max(0, Math.min(1, (event.clientY - box.top) / box.height));
            };
            view.area.addEventListener('pointermove', view.move, { passive: true });
            this.views.set(source, view);
            this.onscreen.observe(source);
            this._run();
            return true;
        }

        update(source, config) {
            const view = this.views.get(source);
            if (!view) return;
            view.config = config;
            view.recolor = true;
        }

        detach(source) {
            const view = this.views.get(source);
            if (!view) return;
            this.views.delete(source);
            this.onscreen.unobserve(source);
            view.unwatch();
            view.area.removeEventListener('pointermove', view.move);
            view.host.classList.remove('skin-live');
            view.canvas.remove();
            if (this.gl) [view.mask.texture, view.gradientTexture].forEach(texture => texture && this.gl.deleteTexture(texture));
        }

        _run() {
            if (!this.frame && this.views.size) this.frame = requestAnimationFrame(now => this._drawAll(now));
        }

        _drawAll(now) {
            this.frame = 0;
            this.tick++;
            let fresh = 4; // so many new previews per frame, or opening the workshop would stutter
            for (const view of [...this.views.values()]) {
                if (!view.source.isConnected) { this.detach(view.source); continue; }
                if (!view.onscreen) continue;
                // Small previews: every third frame is enough, and not all at once
                if (!view.timer && !view.smooth && !view.dirty && (this.tick + view.order) % 3) continue;
                if (!SkinCanvas.isShown(view.canvas)) continue;
                if (!this.gl) break;
                if (view.dirty && !view.timer && fresh-- <= 0) continue;
                this._draw(view, now);
            }
            if (this.gl) this._run();
        }

        _measure(view) {
            const box = SkinCanvas.placeCanvas(view.canvas, view.source);
            SkinCanvas.drawMask(view.mask, view.source, box);
            view.mask.texture = this._upload(this.gl.TEXTURE0, view.mask.texture, view.mask, true);
            if (view.canvas.width !== view.mask.width || view.canvas.height !== view.mask.height) {
                view.canvas.width = view.mask.width;
                view.canvas.height = view.mask.height;
            }
            view.dirty = false;
        }

        _recolor(view) {
            const strip = document.createElement('canvas');
            strip.width = 512;
            strip.height = 1;
            const context = strip.getContext('2d'), fill = context.createLinearGradient(0, 0, 512, 0);
            const colors = view.config.colors?.length ? view.config.colors : DEFAULT_COLORS;
            colors.forEach((color, index) => fill.addColorStop(index / Math.max(1, colors.length - 1), color));
            context.fillStyle = fill;
            context.fillRect(0, 0, 512, 1);
            view.gradientTexture = this._upload(this.gl.TEXTURE1, view.gradientTexture, strip, false);
            view.recolor = false;
        }

        _draw(view, now) {
            const { gl, uniforms } = this, { config } = view;
            if (view.dirty) this._measure(view);
            if (view.recolor) this._recolor(view);
            const wanted = { scale: Number(config.scale ?? 10), complexity: Number(config.complexity ?? 0.5), contrast: Number(config.contrast ?? 1) };
            if (!view.physics || !view.smooth) view.physics = wanted;
            else for (const key in wanted) view.physics[key] += (wanted[key] - view.physics[key]) * 0.12;
            for (const axis of ['x', 'y']) view.mouse[axis] += (view.target[axis] - view.mouse[axis]) * 0.08;

            const { width, height } = view.canvas;
            if (this.canvas.width < width) this.canvas.width = width;
            if (this.canvas.height < height) this.canvas.height = height;
            gl.viewport(0, 0, width, height);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, view.mask.texture);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, view.gradientTexture);
            // Wrapped, or after hours the numbers get too big for a phone's precision
            const speed = stillMedia.matches ? 0 : Math.max(0, Number(config.speed ?? 0.5));
            gl.uniform1f(uniforms.time, (now * 0.001 * speed) % 1000);
            gl.uniform1f(uniforms.scale, view.physics.scale);
            gl.uniform1f(uniforms.complexity, view.physics.complexity);
            gl.uniform1f(uniforms.contrast, view.physics.contrast);
            gl.uniform1f(uniforms.flow_type, Number(config.flow ?? 0));
            gl.uniform1f(uniforms.hue_shift, Number(config.hue ?? 0));
            gl.uniform1f(uniforms.light_mode, config.lightMode ? 1 : 0);
            gl.uniform2f(uniforms.mouse, view.mouse.x, view.mouse.y);
            gl.uniform2f(uniforms.resolution, width, height);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            view.context.clearRect(0, 0, width, height);
            view.context.drawImage(this.canvas, 0, this.canvas.height - height, width, height, 0, 0, width, height);
            view.host.classList.add('skin-live');
        }
    }

    window.LegendaryMetalFx = new LegendaryMetalRenderer();
})();
