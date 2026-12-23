import {
  BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute,
  Mesh, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, Color,
} from 'three';
import type { IslandId, Shot } from '@/content/site';
import { fragmentShader, vertexShader } from './shader';

const PLACES: Record<IslandId, [number, number, number]> = {
  setups: [0, 0, 0], plugins: [105, -34, -40], menus: [-40, -80, 70], configs: [-190, -104, -10], optimizations: [-310, -150, -60],
};
const FOV = 30;
const NAV = 84; // height kept free for the navigation bar on narrow screens

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

async function load(id: IslandId, base: string) {
  const response = await fetch(`${base}${id}.bin`);
  if (!response.ok || !response.body) throw new Error(`Could not load island ${id}`);
  return new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

function faces(data: Uint8Array): BufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  const buffer = new InstancedInterleavedBuffer(data, 20);
  ['place', 'paint', 'sun', 'open', 'lamp'].forEach((name, i) => geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, i * 4, name !== 'place')));
  geometry.instanceCount = data.length / 20;
  return geometry;
}

type Options = { canvas: HTMLCanvasElement; chapters: HTMLElement[]; shots: Shot[]; covered: boolean[]; still: boolean; base: string; onReady: () => void };

/** Draws the islands and moves the camera along the chapters as the page scrolls. Returns a cleanup function. */
export async function startWorld({ canvas, chapters, shots, covered, still, base, onReady }: Options) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 4, 700);
  const shared = {
    sunColor: { value: new Color(1.5, 1.12, 0.78) }, skyColor: { value: new Color(0.42, 0.62, 0.7) }, time: { value: 0 }, fade: { value: new Vector2(160, 320) },
  };
  const IDS = [...new Set(shots.map((shot) => shot.island))];
  const builds = {} as Record<IslandId, { value: number }>;
  const meshes: Mesh[] = [];
  let stopped = false, frame = 0, visible = true, ratio = Math.min(devicePixelRatio, 1.75);

  const add = async (id: IslandId) => {
    const data = await load(id, base);
    if (stopped) return;
    builds[id] = { value: 0 };
    const material = new ShaderMaterial({
      glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: { ...shared, build: builds[id] }, side: DoubleSide,
      transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    });
    const mesh = new Mesh(faces(data), material);
    mesh.frustumCulled = false;
    mesh.position.set(...PLACES[id]);
    meshes.push(mesh);
    scene.add(mesh);
  };

  await add(shots[0].island);
  const born = performance.now();

  const target = new Vector3();
  let width = 0, height = 0, shown = -1, last = born, slow = 0;

  // On narrow screens the island gets the space between the navigation bar and the words.
  const words = chapters[covered.indexOf(false)]?.querySelector('.chapter-text');
  let room = 1;
  const resize = () => {
    width = canvas.clientWidth; height = canvas.clientHeight;
    if (!width || !height) return;
    if (words) room = Math.max(80, words.querySelector('h2')!.getBoundingClientRect().top - words.getBoundingClientRect().top - NAV);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    if (still) requestAnimationFrame(() => draw(performance.now()));
  };

  const draw = (now: number) => {
    if (stopped || !width) return;
    const vh = innerHeight, tops = chapters.map((el) => el.getBoundingClientRect());
    // Position along the story: whole numbers rest on a chapter, fractions travel between two.
    let goal = 0;
    for (let i = 1; i < tops.length; i++) goal += ease(clamp(1 - tops[i].top / vh));
    if (still) goal = Math.round(goal);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    shown = shown < 0 || still ? goal : mix(shown, goal, 1 - Math.exp(-dt * 7));

    const i = Math.min(shots.length - 1, Math.floor(shown)), j = Math.min(shots.length - 1, i + 1), t = shown - i;
    const a = shots[i], b = shots[j], pa = PLACES[a.island], pb = PLACES[b.island];
    const rest = clamp(-tops[Math.round(shown)].top / Math.max(1, tops[Math.round(shown)].height - vh));
    const sway = still ? 0 : Math.sin(now / 4200) * 0.035;
    const turn = mix(a.turn, b.turn, t) + sway + (still ? 0 : (goal + rest) * 0.06), tilt = mix(a.tilt, b.tilt, t);
    const fit = width > 900 ? Math.max(1, 1.55 / camera.aspect) : Math.max(1, 0.86 / camera.aspect, (0.9 * height) / room);
    // Leave room for the words: beside the island on wide screens, below it on narrow ones.
    if (width > 900) camera.setViewOffset(width, height, -width * mix(a.shift ?? 0.2, b.shift ?? 0.2, t), 0, width, height);
    else camera.setViewOffset(width, height, 0, height / 2 - NAV - room / 2, width, height);
    const travel = a.island === b.island ? 0 : Math.sin(t * Math.PI) * 55;
    const distance = mix(a.distance, b.distance, t) * fit + travel;
    target.set(mix(pa[0], pb[0], t) + 24, mix(pa[1] + a.height, pb[1] + b.height, t), mix(pa[2], pb[2], t) + 24);
    camera.position.set(target.x + Math.sin(turn) * Math.cos(tilt) * distance, target.y + Math.sin(tilt) * distance, target.z + Math.cos(turn) * Math.cos(tilt) * distance);
    camera.lookAt(target);

    // Chapters with their own picture hide the islands, which fade as the visitor scrolls past.
    canvas.style.opacity = String(ease(clamp(mix(covered[i] ? 0 : 1, covered[j] ? 0 : 1, t) * 1.8 - 0.7)));
    // Each island assembles while its chapter is on screen.
    for (const id of IDS) {
      if (!builds[id]) continue;
      if (still) { builds[id].value = 1; continue; }
      const { top, height: h } = tops[shots.findIndex((shot, n) => shot.island === id && !covered[n])];
      const wanted = clamp((vh * 0.45 - top) / (vh * 0.45 + (h - vh) * 0.75));
      builds[id].value = mix(builds[id].value, wanted, 1 - Math.exp(-dt * 6));
    }
    shared.time.value = still ? 0 : (now - born) / 1000;
    shared.fade.value.set(distance + 45, distance + 170);
    renderer.render(scene, camera);

    // Drop the resolution once if this device can't keep up.
    slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 45 && ratio > 1) { ratio = 1; slow = 0; resize(); }
  };

  const loop = (now: number) => {
    frame = 0;
    if (stopped || !visible) return;
    draw(now);
    frame = requestAnimationFrame(loop);
  };
  const wake = () => { if (!still && !frame && !stopped) { last = performance.now(); frame = requestAnimationFrame(loop); } };

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
  sight.observe(canvas);
  const onScroll = () => { if (visible) requestAnimationFrame(draw); };
  if (still) addEventListener('scroll', onScroll, { passive: true });

  resize();
  draw(performance.now());
  onReady();
  wake();
  Promise.all(IDS.filter((id) => id !== shots[0].island).map(add)).then(() => still && draw(performance.now()), (error) => console.error(error));

  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    sizes.disconnect();
    sight.disconnect();
    removeEventListener('scroll', onScroll);
    meshes.forEach((mesh) => { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); });
    renderer.dispose();
  };
}
