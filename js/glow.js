/* The camera lens: soft glow round flames, film-like colour, darker corners. Skipped on slow devices. */
(() => {
  Lib.glow = renderer => {
    const T = window.THREE, gl = renderer.getContext();
    if (!renderer.capabilities.isWebGL2 || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
    const rt = samples => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples, depthBuffer: !!samples });
    const main = rt(4), a = [rt(0), rt(0)], b = [rt(0), rt(0)];
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(); quad.frustumCulled = false; sc.add(quad);
    const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const M = (f, uniforms) => new T.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;' + f, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    const bright = M('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int x=0;x<2;x++)for(int y=0;y<2;y++)c+=min(texture2D(t,u+(vec2(x,y)*2.-1.)*p).rgb,vec3(6.));c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,1.9,l),1.);}', { t: { value: null }, p: { value: new T.Vector2() } });
    const blur = M('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316;c+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { t: { value: null }, d: { value: new T.Vector2() } });
    const final = M(`uniform sampler2D t,g1,g2;uniform float e;
      vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
      const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
      const mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      void main(){vec3 c=texture2D(t,u).rgb+texture2D(g1,u).rgb*.42+texture2D(g2,u).rgb*.5;
      c=clamp(O*rrt(I*(c*e/.6)),0.,1.);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.93);
      c=mix(c*1.055*vec3(1.,.985,.97),c,smoothstep(0.,.6,l));vec2 q=u-.5;c*=1.-dot(q,q)*.62;
      c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;gl_FragColor=vec4(c,1.);}`, { t: { value: main.texture }, g1: { value: a[0].texture }, g2: { value: b[0].texture }, e: { value: 1 } });
    const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
    const soften = (from, pair, r) => { const w = pair[0].width, h = pair[0].height; for (let i = 0; i < r; i++) { blur.uniforms.t.value = i ? pair[0].texture : from; blur.uniforms.d.value.set((1 + i) / w, 0); pass(blur, pair[1]); blur.uniforms.t.value = pair[1].texture; blur.uniforms.d.value.set(0, (1 + i) / h); pass(blur, pair[0]); } };
    let W = 4, H = 4;
    return {
      size(w, h) { W = w; H = h; main.setSize(w, h); a.forEach(x => x.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2))); b.forEach(x => x.setSize(Math.max(2, w >> 4), Math.max(2, h >> 4))); },
      render(scene, camera, exposure) {
        renderer.setRenderTarget(main); renderer.render(scene, camera);
        bright.uniforms.t.value = main.texture; bright.uniforms.p.value.set(1 / W, 1 / H); pass(bright, a[1]);
        soften(a[1].texture, a, 1); soften(a[0].texture, b, 2);
        final.uniforms.e.value = exposure; pass(final, null);
      },
    };
  };
})();
