import * as THREE from 'three'; import * as P from './plan.js';
import { initMaterials, setScene, flush, layers, M, SCAT, ROOFQ, TREES, PLACED, solids } from './kit.js';
import { buildHouse, floors, lamps } from './house.js'; import { buildSite, fences, poly } from './site.js';
window.__go = () => { window.addEventListener('unhandledrejection', e => e.preventDefault()); const sc = new THREE.Scene(); initMaterials(); setScene(sc); buildHouse(); buildSite(); flush();
 const chunks = []; let off = 0; const push = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o = off; chunks.push(b); off += b.length; return o; };
 const meshes = []; for (const [l, g] of Object.entries(layers)) for (const m of g.children) { if (m.isInstancedMesh || m.name === 'ground') continue; const G = m.geometry, A = G.attributes, f = a => a ? push(Float32Array.from(a.array)) : -1; meshes.push({ name: m.name === 'hill' ? 'site|hill' : m.name, v: A.position.count, i: G.index.count, P: f(A.position), N: f(A.normal), U: f(A.uv), C: f(A.color), I: push(Uint32Array.from(G.index.array)) }); }
 const all = new Uint8Array(off); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; } window.__bin = all;
 return { meshes, scat: SCAT, roofq: ROOFQ, trees: TREES, placed: [...PLACED].map(([k, L]) => [k, L.map(([m, c]) => [m.toArray(), c])]), floors, solids, lamps, fences, poly, rooms: { G: P.gRooms, F: P.fRooms }, boundary: P.boundary, mask: window.__mask.toDataURL() }; };
