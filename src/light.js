// Indirect light. Inside the house every surface reads a pre-computed 3D grid of bounced daylight and lamp light
// (made by bake.mjs); outside it falls back to the sky. Also adds soft contact shading and leaf sway.
import * as THREE from 'three';
import { canvas } from './kit.js';
export const windTime = { value: 0 };
export const VOL = { lo: [-14.6, -.1, -15.8], n: [90, 23, 91], cell: .35 };
const size = VOL.n.map(v => v * VOL.cell), blank = () => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; };
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const U = { uT: windTime, uVL: { value: blank() }, uVD: { value: blank() }, uOn: { value: 0 }, uK: { value: 1 }, uLo: { value: new THREE.Vector3(...VOL.lo) }, uSz: { value: new THREE.Vector3(...size) }, sG: { value: black }, sF: { value: black } };
export const RANGE = 4; // brightest value stored in the grid
export function patch(m, { sway = 0, leaf = 0 } = {}) {
  m.customProgramCacheKey = () => 'lit' + sway + leaf;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform float uT; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${sway ? `{ vec3 wp = position;
      #ifdef USE_INSTANCING
        wp += instanceMatrix[3].xyz;
      #endif
      float k = ${sway.toFixed(3)} * clamp(position.y, 0., 9.) * .3; transformed.x += (sin(uT*1.2 + wp.x*.3 + wp.z*.2) + .35*sin(uT*3.1 + position.y*2. + wp.x)) * k; transformed.z += cos(uT*.95 + wp.z*.35 + position.x) * k * .6; }` : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
      vW = (modelMatrix * q).xyz; }`);
    s.fragmentShader = 'varying vec3 vW; uniform highp sampler3D uVL, uVD; uniform float uOn, uK; uniform vec3 uLo, uSz; uniform sampler2D sG, sF;\n' + (leaf ? s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')) : s.fragmentShader).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      vec3 nW = inverseTransformDirection(normal, viewMatrix), gW = inverseTransformDirection(nonPerturbedNormal, viewMatrix); float inside = 0.;
      { vec3 a = vW + gW*.3 - uLo, b = uSz - a, e = min(a, b); inside = uOn * smoothstep(0., .9, min(min(e.x, e.z), e.y + .5)); 
        if (inside > 0.) { a.y = vW.y < 3.75 ? min(a.y, 3.5) : max(a.y, 4.2); vec3 p = a / uSz; vec4 T = texture(uVL, p), V = texture(uVD, p); vec3 L = T.rgb / max(T.a, .01); L *= L * L * ${RANGE.toFixed(1)}; L = mix(L, vec3(dot(L, vec3(.3, .59, .11))), .3) * uK + .012; vec3 D = V.xyz / max(V.a, .01) * 2. - 1.; float f = max(.12, 1. + 1.4 * dot(D, nW));
          vec2 q = vW.xz / 36. + .5; float c = 0.; if (gW.y > .7) c = vW.y > 3.75 ? texture2D(sF, q).r : vW.y > .55 ? texture2D(sG, q).r : 0.; f *= 1. - .6 * c;
          irradiance = mix(irradiance, L * f * PI, inside); vec3 rW = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); radiance = mix(radiance, L * max(.3, 1. + 1.5 * dot(D, rW)), inside); /* rooms reflect the room, not the sky */ } }
      ${leaf ? `irradiance *= vec3(1.3, 1.35, .9); radiance *= .25;` : ''}`); };
  return m;
}
// contact shadows: blurred footprints of walls and furniture
export function bakeContact(solids, segs) { const S = 1024, W = 36, k = S / W, X = v => (v + W / 2) * k;
  for (const [u, l, y] of [['sG', 'G', .6], ['sF', 'F', 3.9]]) { const c = canvas(S, S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); for (const [blur, a] of [[.07, .5], [.28, .7]]) { g.filter = `blur(${blur * k}px)`; g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,255,255,${a})`;
      for (const [x0, z0, x1, z1, t] of segs[l]) { const h = z0 === z1; g.fillRect(X(x0 - (h ? 0 : t / 2)), X(z0 - (h ? t / 2 : 0)), (x1 - x0 + (h ? 0 : t)) * k, (z1 - z0 + (h ? t : 0)) * k); }
      for (const s of solids) if (s.y0 < y + .3 && s.y1 > y + .1 && s.y0 > y - .1 && s.y1 - s.y0 < 2.6 && Math.max(s.x1 - s.x0, s.z1 - s.z0) < 6) g.fillRect(X(s.x0), X(s.z0), (s.x1 - s.x0) * k, (s.z1 - s.z0) * k); } }); const t = new THREE.CanvasTexture(c); t.flipY = false; U[u].value = t; } }
const vols = {}; let cpu = null;
export async function loadVolumes() { for (const m of ['day', 'eve']) { const src = self.__A['vol_' + m]; if (!src) return; const im = new Image(); im.src = src; await im.decode(); const [nx, ny, nz] = VOL.n, w = nx * ny, d = canvas(w, nz * 3, g => g.drawImage(im, 0, 0)).getContext('2d').getImageData(0, 0, w, nz * 3).data;
    const mk = o => { const a = new Uint8Array(nx * ny * nz * 4); for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = ((z + o) * w + y * nx + x) * 4, j = (z * nx * ny + y * nx + x) * 4; const q = d[((z + nz * 2) * w + y * nx + x) * 4] > 127 ? 1 : .2; a[j] = d[i] * q; a[j + 1] = d[i + 1] * q; a[j + 2] = d[i + 2] * q; a[j + 3] = 255 * q; } /* points touching a wall hardly count */ const t = new THREE.Data3DTexture(a, nx, ny, nz); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }; vols[m] = [mk(0), mk(nz)]; } }
export function useVolume(m, k) { if (!vols[m]) return; [U.uVL.value, U.uVD.value] = vols[m]; U.uOn.value = 1; U.uK.value = k; cpu = vols[m][0].image; }
// brightness at a point (for eye adaptation); 1 = outdoors
export function lightAt(p) { if (!cpu) return 1; const i = VOL.lo.map((l, k) => Math.floor(([p.x, p.y, p.z][k] - l) / VOL.cell)); if (i.some((v, k) => v < 1 || v >= VOL.n[k] - 1)) return 1; const j = (i[2] * cpu.width * cpu.height + i[1] * cpu.width + i[0]) * 4, v = (cpu.data[j] + cpu.data[j + 1] + cpu.data[j + 2]) / 3 / Math.max(1, cpu.data[j + 3]); return v * v * v * RANGE; }
