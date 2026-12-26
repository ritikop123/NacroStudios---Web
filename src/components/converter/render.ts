// Draws the previews: 3D models with three.js, flat textures on a canvas. Loaded when the first preview is needed.
import {
  Box3, BufferGeometry, CanvasTexture, Color, DirectionalLight, Euler, Float32BufferAttribute, Group, HemisphereLight, MathUtils, Matrix4, Mesh,
  MeshLambertMaterial, NearestFilter, OrthographicCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Box, Picture, Preview, Side, Vec } from '@/lib/converter/types';

type Model = Extract<Preview, { kind: 'model' }>;

async function paint({ png, animated }: Picture) {
  const image = await createImageBitmap(new Blob([png], { type: 'image/png' }), { premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = animated ? image.width : image.height;
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  image.close();
  return canvas;
}

/** The corners of a face seen from outside: top left, bottom left, bottom right, top right. */
const corners: Record<Side, (a: Vec, b: Vec) => Vec[]> = {
  north: ([x, y, z], [X, Y]) => [[X, Y, z], [X, y, z], [x, y, z], [x, Y, z]],
  south: ([x, y], [X, Y, Z]) => [[x, Y, Z], [x, y, Z], [X, y, Z], [X, Y, Z]],
  west: ([x, y, z], [, Y, Z]) => [[x, Y, z], [x, y, z], [x, y, Z], [x, Y, Z]],
  east: ([, y, z], [X, Y, Z]) => [[X, Y, Z], [X, y, Z], [X, y, z], [X, Y, z]],
  up: ([x, , z], [X, Y, Z]) => [[x, Y, z], [x, Y, Z], [X, Y, Z], [X, Y, z]],
  down: ([x, y, z], [X, , Z]) => [[x, y, Z], [x, y, z], [X, y, z], [X, y, Z]],
};

function place(box: Box) {
  if (!box.rotation) return undefined;
  const { origin, angles, rescale } = box.rotation;
  const [x, y, z] = angles.map(MathUtils.degToRad);
  const matrix = new Matrix4().makeTranslation(...origin).multiply(new Matrix4().makeRotationFromEuler(new Euler(x, y, z, 'ZYX')));
  if (rescale) {
    // Widens a turned plane again, so its corners reach the edges of the block.
    const size = 1 / Math.cos(Math.max(...angles.map((angle) => Math.abs(MathUtils.degToRad(angle)))));
    if (Number.isFinite(size) && size < 4) matrix.scale(new Vector3(x ? 1 : size, y ? 1 : size, z ? 1 : size));
  }
  return matrix.multiply(new Matrix4().makeTranslation(-origin[0], -origin[1], -origin[2]));
}

async function build({ boxes, textures, turn }: Model) {
  const group = new Group();
  const canvases = await Promise.all(textures.map((picture) => paint(picture).catch(() => undefined)));
  // One mesh for each texture, and one for the faces whose texture is missing.
  for (let texture = -1; texture < canvases.length; texture++) {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (const box of boxes) {
      const matrix = place(box);
      for (const [side, face] of Object.entries(box.faces) as [Side, NonNullable<Box['faces'][Side]>][]) {
        if (face.texture !== texture) continue;
        const start = position.length / 3;
        const [u1, v1, u2, v2] = face.uv;
        corners[side](box.from, box.to).forEach((corner, i) => {
          const point = new Vector3(...corner);
          if (matrix) point.applyMatrix4(matrix);
          position.push(point.x - 8, point.y - 8, point.z - 8);
          const turned = (i + face.turn) % 4;
          uv.push((turned < 2 ? u1 : u2) / 16, 1 - (turned === 0 || turned === 3 ? v1 : v2) / 16);
        });
        index.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
    }
    if (!index.length) continue;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const canvas = canvases[texture];
    const material = new MeshLambertMaterial({ transparent: true, alphaTest: 0.05 });
    if (canvas) {
      material.map = new CanvasTexture(canvas);
      material.map.magFilter = NearestFilter;
      material.map.minFilter = NearestFilter;
      material.map.generateMipmaps = false;
      material.map.colorSpace = SRGBColorSpace;
    } else material.color = new Color('#c93ad8');
    group.add(new Mesh(geometry, material));
  }
  // Turned the way it lies in the inventory.
  group.rotation.set(...turn.map(MathUtils.degToRad) as Vec, 'XYZ');
  const scene = new Scene();
  scene.add(group, new HemisphereLight('#ffffff', '#8a97a0', 2.1));
  const sun = new DirectionalLight('#ffffff', 1.7);
  sun.position.set(-3, 5, 6);
  scene.add(sun);
  const bounds = new Box3().setFromObject(group);
  const center = bounds.getCenter(new Vector3());
  group.position.sub(center);
  return { scene, group, size: bounds.getSize(new Vector3()) };
}

function clear(group: Group) {
  for (const child of group.children) {
    const { geometry, material } = child as Mesh<BufferGeometry, MeshLambertMaterial>;
    geometry.dispose();
    material.map?.dispose();
    material.dispose();
  }
}

function camera(half: number) {
  const view = new OrthographicCamera(-half, half, half, -half, 0.1, 4000);
  view.position.set(0, 0, 1000);
  return view;
}

let small: WebGLRenderer | undefined;
const thumbSize = 144;

/** A picture of the item for in the table. */
export async function thumbnail(preview: Preview): Promise<string | undefined> {
  if (preview.kind === 'none') return undefined;
  if (preview.kind === 'flat') return (await flat(preview)).toDataURL();
  const { scene, group, size } = await build(preview);
  try {
    // One renderer for the whole table, because browsers allow only a few.
    if (!small) {
      small = new WebGLRenderer({ alpha: true, antialias: true });
      small.setSize(thumbSize, thumbSize, false);
    }
    small.render(scene, camera(Math.max(size.x, size.y, 0.1) * 0.54));
    return small.domElement.toDataURL();
  } finally {
    clear(group);
  }
}

async function flat({ textures }: Extract<Preview, { kind: 'flat' }>) {
  const layers = await Promise.all(textures.map(paint));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(...layers.map(({ width }) => width));
  canvas.height = Math.max(...layers.map(({ height }) => height));
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  for (const layer of layers) context.drawImage(layer, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Shows the model in `canvas`, where it can be turned and zoomed. Returns what stops it. */
export async function show(preview: Model, canvas: HTMLCanvasElement) {
  const { scene, group, size } = await build(preview);
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  // Room for the model from every side.
  const half = Math.max(size.length() / 2, 0.1) * 1.05;
  const view = camera(half);
  const controls = new OrbitControls(view, canvas);
  controls.enablePan = false;
  controls.minZoom = 0.5;
  controls.maxZoom = 8;
  const draw = () => renderer.render(scene, view);
  controls.addEventListener('change', draw);
  const fit = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const wide = width / height;
    view.left = -half * Math.max(1, wide);
    view.right = -view.left;
    view.top = half * Math.max(1, 1 / wide);
    view.bottom = -view.top;
    view.updateProjectionMatrix();
    draw();
  });
  fit.observe(canvas);
  return () => {
    fit.disconnect();
    controls.dispose();
    clear(group);
    renderer.dispose();
  };
}
