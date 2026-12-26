// Works out where furniture stands once it is placed on the floor, with the same steps as NacroPacks and the game.
import { corners, turn } from './back';
import { at } from './options';
import type { Box, Display, Vec } from './types';
import type { Data } from './yaml';

const round = (value: number) => Math.round(value * 1000) / 1000;
const numbers = (value: unknown) => (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : typeof value === 'number' ? [value] : []).map(Number).filter(Number.isFinite);
function three(value: unknown, otherwise: number): Vec {
  const list = numbers(value);
  return list.length === 3 ? list as Vec : list.length === 1 ? [list[0], list[0], list[0]] : [otherwise, otherwise, otherwise];
}
/** Turns a point by the four numbers of `left_rotation` and `right_rotation`. */
function spin(point: Vec, value: unknown): Vec {
  const list = numbers(value);
  const size = Math.hypot(...list);
  if (list.length !== 4 || !size) return point;
  const [x, y, z, w] = list.map((each) => each / size);
  const cross = ([a, b, c]: Vec): Vec => [y * c - z * b, z * a - x * c, x * b - y * a];
  const once = cross(point);
  const twice = cross(once);
  return point.map((each, i) => each + 2 * (w * once[i] + twice[i])) as Vec;
}

/**
 * Where a model with these `furniture` options stands, or nothing when it does not go on the floor. The answer is where
 * the middle of the model goes, and then its three directions, in pixels. 0 is the middle of the floor of its block, and
 * the player who places it stands on the side of +z.
 */
export function standing(furniture: Data, shown: (where: string) => Display | undefined): Vec[] | undefined {
  const limited = at(furniture, 'limited_placing');
  const floor = at(limited, 'floor') === true;
  if (limited && !floor) return undefined;
  const option = (name: string) => at(furniture, `properties.${name}`);
  const transform = String(option('display_transform') ?? 'NONE').toLowerCase();
  const fixed = transform === 'fixed';
  const display = transform === 'none' ? undefined : shown(transform);
  const [scale, translation] = [three(option('scale'), fixed ? 0.5 : 1), three(option('translation'), 0)];

  const place = (start: Vec): Vec => {
    let point = start;
    if (display) {
      point = point.map((value, i) => value * display.scale[i]) as Vec;
      for (const axis of [2, 1, 0] as const) point = turn(point, axis, display.rotation[axis]);
      point = point.map((value, i) => value + display.translation[i]) as Vec;
    }
    // The game shows the back of an item to the front.
    point = spin([-point[0], point[1], -point[2]], option('right_rotation'));
    point = spin(point.map((value, i) => value * scale[i]) as Vec, option('left_rotation'));
    point = point.map((value, i) => value + translation[i] * 16) as Vec;
    // Like an item in a frame on the floor, it lies on its back there.
    if (fixed && floor) point = turn(point, 0, -90);
    return [point[0], point[1] + (fixed ? 0 : 8), point[2]];
  };
  const middle = place([0, 0, 0]);
  return [middle, ...([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec[]).map((step) => place(step).map((value, i) => value - middle[i]) as Vec)];
}

/** Puts a model that has no furniture options yet on the floor, in the middle of its block. */
export function onFloor(boxes: Box[]): Data | undefined {
  // Glows and particles are drawn on planes, and may go through the floor.
  const thick = boxes.filter(({ from, to }) => from.every((value, i) => Math.abs(to[i] - value) > 0.01));
  const points = (thick.length ? thick : boxes).flatMap(corners);
  if (!points.length) return undefined;
  const ends = ([0, 1, 2] as const).map((i) => [Math.min(...points.map((point) => point[i])), Math.max(...points.map((point) => point[i]))]);
  const middle = (i: number) => (ends[i][0] + ends[i][1]) / 2;
  const down = -8 - ends[1][0];
  // Its maker already put it in the middle, give or take a part that sticks out.
  const off = (i: number) => Math.abs(middle(i)) > 8 ? middle(i) : 0;
  const translation = [off(0), Math.abs(down) > 1 ? down : 0, off(2)].map((value) => round(value / 16));
  return translation.some(Boolean) ? { translation: translation.join(',') } : undefined;
}
