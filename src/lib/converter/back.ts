// Puts a model on a player's back. The game only draws item models on the head, so the item goes in the helmet slot and
// its `head` position is moved down to the back.
import { words } from './ids';
import type { Box, Display, Vec } from './types';

/** How big a pixel of an item on the head is, next to a pixel of the player. */
export const headScale = 0.625;
/** The middle of the head, above the neck where it turns. */
export const headMiddle = 4;

function turn([x, y, z]: Vec, axis: 0 | 1 | 2, degrees: number): Vec {
  const [cos, sin] = [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)];
  if (axis === 0) return [x, y * cos - z * sin, y * sin + z * cos];
  if (axis === 1) return [x * cos + z * sin, y, z * cos - x * sin];
  return [x * cos - y * sin, x * sin + y * cos, z];
}

/** The corners of a box, seen from the middle of the block. */
function corners({ from, to, rotation }: Box): Vec[] {
  return [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
    let point: Vec = [n & 1 ? from[0] : to[0], n & 2 ? from[1] : to[1], n & 4 ? from[2] : to[2]];
    if (rotation) {
      const { origin, angles } = rotation;
      point = point.map((value, i) => value - origin[i]) as Vec;
      for (const axis of [0, 1, 2] as const) point = turn(point, axis, angles[axis]);
      point = point.map((value, i) => value + origin[i]) as Vec;
    }
    return point.map((value) => value - 8) as Vec;
  });
}

const round = (value: number) => Math.round(value * 100) / 100;
const limit = (value: number) => Math.max(-80, Math.min(80, round(value)));

/** Where the model has to be. `head` is where its maker put it on the head. */
export function onBack(boxes: Box[], id: string, head?: Display): Display {
  const visible = head?.scale.every((size) => size !== 0) ? head : undefined;
  // Its maker already moved it down to the back.
  if (visible && visible.translation[1] <= -8) return visible;

  const rotation: Vec = visible?.rotation ?? [0, 0, 0];
  // This makes a pixel of the model as big as a pixel of the player.
  const start: Vec = visible?.scale ?? [1 / headScale, 1 / headScale, 1 / headScale];
  let [low, high]: [Vec, Vec] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const corner of boxes.flatMap(corners)) {
    let point = corner.map((value, i) => value * start[i] * headScale) as Vec;
    for (const axis of [2, 1, 0] as const) point = turn(point, axis, rotation[axis]);
    low = low.map((value, i) => Math.min(value, point[i])) as Vec;
    high = high.map((value, i) => Math.max(value, point[i])) as Vec;
  }
  if (!Number.isFinite(low[0])) [low, high] = [[0, 0, 0], [0, 0, 0]];

  const kind = words(id);
  const wings = kind.some((word) => /^wings?$/.test(word));
  const [width, height] = wings ? [32, 28] : kind.some((word) => /^capes?$/.test(word)) ? [10, 16] : [10, 12];
  const smaller = Math.min(1, width / (high[0] - low[0] || 1), height / (high[1] - low[1] || 1));
  const x = -(low[0] + high[0]) / 2 * smaller;
  // Wings are held between the shoulders. Other things hang down from them.
  const y = wings ? -4 - (low[1] + high[1]) / 2 * smaller : -0.5 - high[1] * smaller;
  const z = 2.5 - low[2] * smaller;
  return {
    rotation, scale: start.map((value) => Math.min(4, round(value * smaller))) as Vec,
    translation: [limit(x / headScale), limit((y - headMiddle) / headScale), limit(z / headScale)],
  };
}
