// world.js — the archipelago: islands, sea, home runway, villages, landmarks.
// One job: answer "what is the ground like here?" for physics and rendering.

export const RUNWAY = { halfWidth: 20, halfLength: 300, heading: 0, elevation: 6 };

export const ISLANDS = [
  { x: 0,     z: 0,     r: 620,  h: 46,  name: "Home Field",   tint: 0 },
  { x: 1500,  z: 1900,  r: 780,  h: 120, name: "Brine Village", tint: 1 },
  { x: -1700, z: 2400,  r: 640,  h: 150, name: "Lighthouse Rock", tint: 2 },
  { x: 2600,  z: -600,  r: 900,  h: 96,  name: "Amber Farms",  tint: 3 },
  { x: -2400, z: -1200, r: 820,  h: 132, name: "Pine Hollow",  tint: 1 },
  { x: 600,   z: 4200,  r: 980,  h: 170, name: "Crown Island", tint: 2 },
  { x: -900,  z: -3400, r: 760,  h: 88,  name: "Salt Flats",   tint: 3 },
  { x: 3800,  z: 2600,  r: 700,  h: 110, name: "Gull Spit",    tint: 0 },
];

export const VILLAGE = { x: 1500, z: 1900 };
export const LIGHTHOUSE = { x: -1700, z: 2400 };

// Smooth island dome with a little ridge noise so coastlines are not circles.
function islandHeight(isl, x, z) {
  const dx = x - isl.x, dz = z - isl.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const wobble = 1 + 0.16 * Math.sin(Math.atan2(dz, dx) * 3 + isl.x * 0.001)
                   + 0.08 * Math.sin(Math.atan2(dz, dx) * 7 + isl.z * 0.001);
  const t = d / (isl.r * wobble);
  if (t >= 1) return -14;
  const dome = Math.cos(t * Math.PI * 0.5);
  const ridge = 1 + 0.18 * Math.sin(x * 0.004 + z * 0.003) * Math.sin(z * 0.005);
  return isl.h * dome * dome * ridge - 6;
}

export function heightAt(x, z) {
  let h = -14; // sea floor; the surface of the sea itself is y = 0
  for (const isl of ISLANDS) {
    const ih = islandHeight(isl, x, z);
    if (ih > h) h = ih;
  }
  // Flatten a generous apron around the home runway so takeoffs are fair.
  const rx = Math.abs(x), rz = Math.abs(z);
  if (rx < 150 && rz < 460) {
    const k = Math.max(rx / 150, rz / 460);
    const flat = RUNWAY.elevation;
    h = h * k * k + flat * (1 - k * k);
  }
  return h;
}

export function isOnRunway(x, z) {
  return Math.abs(x) <= RUNWAY.halfWidth && Math.abs(z) <= RUNWAY.halfLength;
}

// Deterministic scatter (trees, houses, rocks) so every visit sees one world.
export function scatter(seed, count, cx, cz, radius) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * radius;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    out.push({ x, z, y: heightAt(x, z), scale: 0.7 + rnd() * 0.9, turn: rnd() * Math.PI });
  }
  return out;
}

export const TREES = ISLANDS.flatMap((isl, i) =>
  scatter(1000 + i * 77, 90, isl.x, isl.z, isl.r * 0.92).filter(p => p.y > 3));
export const HOUSES = scatter(4242, 46, VILLAGE.x, VILLAGE.z, 300).filter(p => p.y > 4);
export const ROCKS = ISLANDS.flatMap((isl, i) =>
  scatter(7000 + i * 31, 26, isl.x, isl.z, isl.r * 1.02).filter(p => p.y > -2 && p.y < 9));

// Puffy trade-wind clouds drifting slowly east, recycled around the plane.
export const CLOUDS = scatter(99, 60, 0, 0, 5200).map(p => ({
  x: p.x, z: p.z, y: 340 + p.scale * 220, scale: 60 + p.scale * 90,
}));
