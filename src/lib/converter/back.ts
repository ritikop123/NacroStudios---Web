// Puts a model on a player's back. The game only draws item models on the head, so the item goes in the helmet slot and
// its `head` position is moved down to the back.
import { words } from './ids';
import type { Box, Display, Vec } from './types';

/** How big a pixel of an item on the head is, next to a pixel of the player. */
export const headScale = 0.625;
/** The middle of the head, above the neck where it turns. */
export const headMiddle = 4;

export function turn([x, y, z]: Vec, axis: 0 | 1 | 2, degrees: number): Vec {
  const [cos, sin] = [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)];
  if (axis === 0) return [x, y * cos - z * sin, y * sin + z * cos];
  if (axis === 1) return [x * cos + z * sin, y, z * cos - x * sin];
  return [x * cos - y * sin, x * sin + y * cos, z];
}

/** The corners of a box, seen from the middle of the block. */
export function corners({ from, to, rotation }: Box): Vec[] {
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

/**
 * How far to turn a model that its maker did not put on the head. The inventory shows it from its best side, so that side
 * goes to the back. Wings also have to be spread to the left and right, and stick out away from the player.
 */
function facing(points: Vec[], wings: boolean, [tilt, inventory, lean]: Vec): Vec {
  const quarter = Math.round(inventory / 90) * 90;
  let yaw = !tilt && !lean && Math.abs(inventory - quarter) < 10 ? quarter : 0;
  if (!wings || !points.length) return [0, yaw, 0];
  const size = (i: number, turned: Vec[]) => Math.max(...turned.map((point) => point[i])) - Math.min(...turned.map((point) => point[i]));
  const at = (degrees: number) => points.map((point) => turn(point, 1, degrees));
  if (size(2, at(yaw)) > size(0, at(yaw))) yaw += 90;
  const depths = at(yaw).map((point) => point[2]).sort((a, b) => a - b);
  const middle = (depths[(depths.length - 1) >> 1] + depths[depths.length >> 1]) / 2;
  // Flat wings look the same from both sides.
  if (depths[depths.length - 1] - depths[0] > 4 && middle - depths[0] > 2 * (depths[depths.length - 1] - middle)) yaw += 180;
  return [0, (yaw % 360 + 360) % 360, 0];
}

/** Where the model has to be. `head` is where its maker put it on the head, and `inventory` how it is turned there. */
export function onBack(boxes: Box[], id: string, inventory: Vec, size: number, head?: Display): Display {
  const visible = head?.scale.every((size) => size !== 0) ? head : undefined;
  const kind = words(id);
  const wings = kind.some((word) => /^wings?$/.test(word));
  const points = boxes.flatMap(corners);
  const rotation: Vec = visible?.rotation ?? facing(points, wings, inventory);
  // This makes a pixel of the model as big as a pixel of the player.
  const start: Vec = visible?.scale ?? [1 / headScale, 1 / headScale, 1 / headScale];
  let [low, high]: [Vec, Vec] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const corner of points) {
    let point = corner.map((value, i) => value * start[i] * headScale) as Vec;
    for (const axis of [2, 1, 0] as const) point = turn(point, axis, rotation[axis]);
    low = low.map((value, i) => Math.min(value, point[i])) as Vec;
    high = high.map((value, i) => Math.max(value, point[i])) as Vec;
  }
  if (!Number.isFinite(low[0])) [low, high] = [[0, 0, 0], [0, 0, 0]];

  // Its maker moved it down, so the size and the turn were chosen for the back. The place only fits when it ends up at the
  // body. Often it is made for an armor stand that rides on the player, and then it would hang below the feet here.
  const chosen = visible !== undefined && visible.translation[1] <= -8;
  if (chosen) {
    const middle = (i: number) => (low[i] + high[i]) / 2 + visible.translation[i] * headScale;
    if (Math.abs(middle(1) + headMiddle + 6) <= 12 && Math.abs(middle(0)) <= 8 && middle(2) > 0 && low[2] + visible.translation[2] * headScale <= 8) {
      return { ...visible, scale: visible.scale.map((value) => Math.min(4, round(value * size))) as Vec };
    }
  }

  const [width, height] = wings ? [32, 28] : kind.some((word) => /^capes?$/.test(word)) ? [10, 16] : [10, 12];
  const sized = (chosen ? 1 : Math.min(1, width / (high[0] - low[0] || 1), height / (high[1] - low[1] || 1))) * size;
  const x = -(low[0] + high[0]) / 2 * sized;
  // Wings are held between the shoulders. Other things hang down from them.
  const y = wings ? -4 - (low[1] + high[1]) / 2 * sized : -0.5 - high[1] * sized;
  const z = 2.5 - low[2] * sized;
  return {
    rotation, scale: start.map((value) => Math.min(4, round(value * sized))) as Vec,
    translation: [limit(x / headScale), limit((y - headMiddle) / headScale), limit(z / headScale)],
  };
}
