// Each instance is one block face, 20 bytes, written by scripts/world/bake.mjs:
//   place  x, y, z, direction      paint  r, g, b, surface kind
//   sun    light at 4 corners      open   sky light at 4 corners
//   lamp   r, g, b, build order (0 is ground that never moves)
export const vertexShader = /* glsl */ `
in vec4 place;
in vec4 paint;
in vec4 sun;
in vec4 open;
in vec4 lamp;
uniform float build;
out vec2 vUv;
out vec3 vWorld;
flat out vec4 vSun;
flat out vec4 vOpen;
flat out vec4 vPaint;
flat out vec3 vLamp;
flat out vec3 vCell;
flat out float vDir;

void main() {
  vec2 c = position.xy;
  float side = mod(place.w, 2.0) < 0.5 ? 1.0 : 0.0;
  vec3 p = place.w < 1.5 ? vec3(side, c.y, c.x) : place.w < 3.5 ? vec3(c.x, side, c.y) : vec3(c, side);
  float order = lamp.w;
  float t = order < 0.002 ? 1.0 : clamp((build * 1.25 - order) / 0.25, 0.0, 1.0);
  float land = 1.0 - pow(1.0 - t, 3.0);
  vec3 cell = place.xyz;
  p = (p - 0.5) * smoothstep(0.0, 0.5, t) + 0.5 + cell;
  p.y += (1.0 - land) * (9.0 + 8.0 * fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))) * 43758.5));
  p.xz += (cell.xz - 24.0) * (1.0 - land) * 0.35;
  vUv = c;
  vCell = cell;
  vDir = place.w;
  vSun = sun; vOpen = open; vPaint = paint; vLamp = lamp.rgb;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorld;
flat in vec4 vSun;
flat in vec4 vOpen;
flat in vec4 vPaint;
flat in vec3 vLamp;
flat in vec3 vCell;
flat in float vDir;
uniform vec3 sunColor;
uniform vec3 skyColor;
uniform float time;
uniform vec2 fade;
out vec4 color;

float hash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float corners(vec4 v) { return mix(mix(v.x, v.y, vUv.x), mix(v.z, v.w, vUv.x), vUv.y); }

void main() {
  vec2 px = min(floor(vUv * 8.0), 7.0);
  vec3 seed = vCell * 8.0 + vec3(px, vDir * 3.0);
  // Patterns soften with distance so they never shimmer.
  float detail = 1.0 - smoothstep(0.12, 0.4, fwidth(vUv.x) + fwidth(vUv.y));
  float grain = hash(seed), k = 1.0, kind = floor(vPaint.a * 255.0 + 0.5);
  vec3 base = pow(vPaint.rgb, vec3(2.2));

  if (kind == 0.0) k = 0.84 + 0.32 * grain;
  else if (kind == 1.0) k = (px.x == 0.0 || px.y == 0.0) ? 0.66 : (px.x == 1.0 || px.y == 7.0) ? 1.2 : 0.94 + 0.12 * hash(vCell);
  else if (kind == 2.0) {
    float row = floor(px.y / 4.0);
    k = (mod(px.y, 4.0) == 0.0 || mod(px.x + row * 4.0, 8.0) == 0.0) ? 0.66 : 0.92 + 0.16 * grain;
  } else if (kind == 3.0) k = mod(px.y, 4.0) == 0.0 ? 0.6 : 0.88 + 0.24 * hash(vCell + floor(px.y / 4.0));
  else if (kind == 5.0) {
    float edge = 5.0 - floor(hash(vec3(vCell.xz * 8.0 + px.x, vDir)) * 2.4);
    if (px.y > edge) base = vec3(0.19, 0.42, 0.1);
    k = 0.84 + 0.32 * grain;
  } else if (kind == 7.0) k = mod(px.y, 4.0) == 0.0 ? 0.4 : 1.1;
  k = mix(1.0, k, detail);

  vec3 lit;
  if (kind == 4.0) lit = base * (1.08 + 0.1 * sin(time * 1.6 + vCell.y * 0.7));
  else lit = base * k * (sunColor * corners(vSun) + skyColor * corners(vOpen) + pow(vLamp, vec3(1.0)) * 2.6);

  if (kind == 7.0 && vDir != 2.0 && vDir != 3.0 && mod(px.y, 4.0) == 2.0 && px.x > 0.0 && px.x < 7.0) {
    // Status lights, each blinking at its own pace.
    float on = step(0.45, grain) * step(0.25, fract(grain * 37.0 + time * (0.2 + grain * 0.5)));
    lit += mix(vec3(0.05, 0.6, 0.42), vec3(0.9, 0.26, 0.06), step(0.5, hash(vCell.yyy + 4.0))) * on;
  }

  lit = lit / (1.0 + max(lit - 0.7, 0.0)); // keep highlights from clipping
  float a = 1.0 - smoothstep(fade.x, fade.y, distance(vWorld, cameraPosition));
  color = vec4(pow(lit, vec3(1.0 / 2.2)) * a, a);
}`;
