// Final image: soft shading where surfaces meet (ambient occlusion), a gentle glow round bright areas, and camera-like colour.
import * as THREE from 'three';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function makePost(renderer, scene, camera) {
  const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const main = new THREE.WebGLRenderTarget(4, 4, { ...opt, samples: 4, depthTexture: depth }), ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), g1 = new THREE.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: false }), g2 = g1.clone();
  const mk = (uniforms, fragmentShader, tone = false) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: tone });
  const px = { value: new THREE.Vector2() }, hp = { value: new THREE.Vector2() }, P = { value: new THREE.Matrix4() }, Pi = { value: new THREE.Matrix4() }, nf = { value: new THREE.Vector2() };
  const LIN = 'uniform vec2 nf; float lin(float d){ return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }\n';
  const aoM = mk({ tD: { value: depth }, px, P, Pi, nf }, `varying vec2 v; uniform sampler2D tD; uniform vec2 px; uniform mat4 P, Pi; ${LIN}
    vec3 pos(vec2 q){ float z = lin(textureLod(tD, q, 0.).r); vec4 r = Pi * vec4(q * 2. - 1., 0., 1.); r.xyz /= r.w; return r.xyz * (z / -r.z); }
    void main(){ vec3 p = pos(v); float dist = -p.z; if (dist > 45.) { gl_FragColor = vec4(1.); return; }
      vec3 a = pos(v + vec2(px.x, 0.)) - p, b = p - pos(v - vec2(px.x, 0.)), c = pos(v + vec2(0., px.y)) - p, d = p - pos(v - vec2(0., px.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
      float R = .55, sr = min(.22, R * P[1][1] * .5 / dist), asp = px.x / px.y, ph = 6.2832 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))), o = 0.;
      for (int i = 0; i < 12; i++) { float k = (float(i) + .5) / 12., t = ph + float(i) * 2.39996; vec3 s = pos(v + vec2(cos(t) * asp, sin(t)) * sr * k) - p; float l = length(s); o += max(0., dot(s / max(l, 1e-4), n) - .12) * smoothstep(R * 1.6, R * .3, l); }
      gl_FragColor = vec4(vec3(mix(clamp(1. - o / 12. * 2.1, 0., 1.), 1., smoothstep(25., 45., dist))), 1.); }`);
  const brM = mk({ t: { value: main.texture }, e: { value: 1 } }, 'varying vec2 v; uniform sampler2D t; uniform float e; void main(){ vec3 c = min(texture2D(t, v).rgb * e, vec3(6.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.1, 2.6, l), 1.); }');
  const blM = mk({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) / 14.); c += texture2D(t, v + d * float(i)).rgb * k; w += k; } gl_FragColor = vec4(c / w, 1.); }');
  const out = mk({ t: { value: main.texture }, tA: { value: ao.texture }, tG: { value: g1.texture }, tD: { value: depth }, hp, nf, e: { value: 1 }, on: { value: 1 } }, `varying vec2 v; uniform sampler2D t, tA, tG, tD; uniform vec2 hp; uniform float e, on; ${LIN}
    void main(){ vec3 c = texture2D(t, v).rgb; if (on > .5) { float z = lin(texture2D(tD, v).r), A = 0., w = 0.; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 q = v + (vec2(x, y) + .5) * hp; float k = 1. / (.02 + abs(lin(textureLod(tD, q, 0.).r) - z) / z * 12.); A += textureLod(tA, q, 0.).r * k; w += k; } A /= w; float l = dot(c, vec3(.33)) * e; c *= mix(A, 1., smoothstep(.6, 3., l) * .6); }
      c += texture2D(tG, v).rgb / e * .10; gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      vec3 h = gl_FragColor.rgb; float y = dot(h, vec3(.2126, .7152, .0722)); h = mix(vec3(y), h, 1.28); h = pow(max(h, 0.), vec3(1.16)) * 1.12; /* a little more punch */ vec2 q = v - .5; h *= 1. - dot(q, q) * .28; gl_FragColor.rgb = max(h, 0.);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160.;
    }`, true);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), out), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad); const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(qs, qc); };
  return { out, setSize(w, h) { w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); main.setSize(w, h); ao.setSize(w >> 1, h >> 1); g1.setSize(w >> 2, h >> 2); g2.setSize(w >> 2, h >> 2); px.value.set(1 / w, 1 / h); hp.value.set(2 / w, 2 / h); },
    render(useAO) { const e = renderer.toneMappingExposure, su = renderer.shadowMap.needsUpdate; renderer.setRenderTarget(main); renderer.render(scene, camera); P.value.copy(camera.projectionMatrix); Pi.value.copy(camera.projectionMatrixInverse); nf.value.set(camera.near, camera.far); out.uniforms.on.value = useAO ? 1 : 0; out.uniforms.e.value = brM.uniforms.e.value = e;
      if (useAO) pass(aoM, ao); pass(brM, g1); const d = blM.uniforms.d.value; for (const r of [1, 2.6]) { blM.uniforms.t.value = g1.texture; d.set(r / g1.width, 0); pass(blM, g2); blM.uniforms.t.value = g2.texture; d.set(0, r / g1.height); pass(blM, g1); } pass(out, null); } };
}
