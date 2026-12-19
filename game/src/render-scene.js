// render-scene.js — golden-hour archipelago in one painterly style.
// One job: project the world from the chase camera and paint sky, sea,
// islands, runway, rings, village and clouds. No game rules live here.

import { heightAt, RUNWAY, TREES, HOUSES, ROCKS, CLOUDS, LIGHTHOUSE, VILLAGE } from "./world.js";
import { clamp } from "./flight-model.js";

export function makeCamera(plane, view) {
  const back = view === "cockpit" ? 2 : 30;
  const up = view === "cockpit" ? 3.2 : 10.5;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + up,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading,
    pitch: plane.pitch * 0.55 - 0.045,
    roll: plane.roll * 0.45,
  };
}

// World point -> screen point (or null behind the camera).
export function projector(cam, w, h) {
  const f = h * 1.12;
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const sinP = Math.sin(cam.pitch), cosP = Math.cos(cam.pitch);
  return (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const rx = dx * cosH - dz * sinH;
    let rz = dx * sinH + dz * cosH;
    // (rx, rz) is now right/forward in camera space
    const ry = dy * cosP - rz * sinP;
    rz = dy * sinP + rz * cosP;
    if (rz < 4) return null;
    const s = f / rz;
    let sx = w / 2 + rx * s, sy = h * 0.46 - ry * s;
    if (cam.roll) { // horizon tilts against the bank, gently
      const cx = w / 2, cy = h * 0.46;
      const cosR = Math.cos(cam.roll), sinR = Math.sin(cam.roll);
      const ox = sx - cx, oy = sy - cy;
      sx = cx + ox * cosR - oy * sinR;
      sy = cy + ox * sinR + oy * cosR;
    }
    return { x: sx, y: sy, scale: s, depth: rz };
  };
}

export function drawSky(ctx, w, h, cam, now) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, "#2c4a7c");
  g.addColorStop(0.45, "#7fa8c9");
  g.addColorStop(0.78, "#f2c98a");
  g.addColorStop(1, "#ffd9a0");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sea fills everything below the horizon; terrain quads paint over it.
  const horizonY = h * 0.46 + cam.pitch * h * 0.9;
  const sea = ctx.createLinearGradient(0, horizonY, 0, h);
  sea.addColorStop(0, "#7d9db4");
  sea.addColorStop(0.25, "#3a7595");
  sea.addColorStop(1, "#265f80");
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, w, h - horizonY);
  // Low sun ahead-left, with a warm halo.
  const sunX = w * 0.30 - Math.sin(cam.heading) * w * 0.22;
  const sunY = h * 0.40 + cam.pitch * h * 0.5;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.42);
  halo.addColorStop(0, "rgba(255,236,190,0.95)");
  halo.addColorStop(0.12, "rgba(255,205,130,0.55)");
  halo.addColorStop(1, "rgba(255,190,110,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h * 0.75);
  ctx.fillStyle = "#fff3d0";
  ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.032, 0, Math.PI * 2); ctx.fill();
  // Distant island silhouettes on the horizon.
  ctx.fillStyle = "rgba(70,96,128,0.34)";
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 0.27 + 0.08 - cam.heading * 0.03) % 1.2) * w;
    const bw = w * (0.16 + (i % 3) * 0.05), bh = h * (0.028 + (i % 2) * 0.02);
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2, h * 0.475);
    ctx.quadraticCurveTo(bx, h * 0.475 - bh * 2, bx + bw / 2, h * 0.475);
    ctx.fill();
  }
  void now;
}

const LAND = ["#7fae56", "#8fbc5e", "#6f9e52", "#a8bf62"];
const SAND = "#e8d29a", ROCK = "#8a7f72", SEA = "#2f7191", SEA_DEEP = "#2a6887";

function groundColour(y, x, z) {
  if (y < 1.5) return ((x + z) / 300 | 0) % 2 ? SEA : SEA_DEEP;
  if (y < 3.5) return SAND;
  if (y > 95) return ROCK;
  const patch = Math.abs(Math.sin(x * 0.0016) * Math.cos(z * 0.0013));
  return LAND[Math.min(3, patch * 4 | 0)];
}

// Terrain as a heading-aligned ribbon of quads, far rows first.
export function drawTerrain(ctx, w, h, cam, project) {
  const rows = [];
  let d = 26;
  while (d < 3400) { rows.push(d); d += 26 + d * 0.11; }
  const cols = 30;
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const grid = rows.map(dist => {
    const half = 90 + dist * 1.3;
    const pts = [];
    for (let c = 0; c <= cols; c++) {
      const lat = -half + (2 * half * c) / cols;
      const x = cam.x + sinH * dist + cosH * lat;
      const z = cam.z + cosH * dist - sinH * lat;
      const y = Math.max(heightAt(x, z), 0);
      pts.push({ x, y, z, p: project(x, y, z) });
    }
    return pts;
  });
  for (let r = grid.length - 2; r >= 0; r--) {
    const haze = clamp(rows[r] / 3400, 0, 1) * 0.55;
    for (let c = 0; c < cols; c++) {
      const a = grid[r][c], b = grid[r][c + 1], e = grid[r + 1][c + 1], f2 = grid[r + 1][c];
      if (!a.p || !b.p || !e.p || !f2.p) continue;
      const midY = (a.y + b.y + e.y + f2.y) / 4;
      ctx.fillStyle = shade(groundColour(midY, a.x, a.z), haze);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(e.p.x, e.p.y); ctx.lineTo(f2.p.x, f2.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function shade(hex, haze) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const mix = (v, target) => Math.round(v + (target - v) * haze);
  return `rgb(${mix(r, 244)},${mix(g, 205)},${mix(b, 160)})`;
}

export function drawRunway(ctx, project, now) {
  const hw = RUNWAY.halfWidth, hl = RUNWAY.halfLength, y = RUNWAY.elevation + 0.4;
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]
    .map(([x, z]) => project(x, y, z));
  if (corners.some(p => !p)) return;
  ctx.fillStyle = "#3d4148";
  poly(ctx, corners); ctx.fill();
  ctx.strokeStyle = "#f4ead2"; ctx.lineWidth = Math.max(1.5, corners[0].scale * 1.2);
  poly(ctx, corners); ctx.stroke();
  // Threshold bars and centreline dashes.
  ctx.fillStyle = "#f8f2df";
  for (let i = -3; i <= 3; i++) {
    quad(ctx, project, i * 5 - 1.4, y + 0.1, -hl + 6, i * 5 + 1.4, -hl + 34);
    quad(ctx, project, i * 5 - 1.4, y + 0.1, hl - 34, i * 5 + 1.4, hl - 6);
  }
  for (let z = -hl + 55; z < hl - 40; z += 46) {
    quad(ctx, project, -1.1, y + 0.1, z, 1.1, z + 24);
  }
  // Edge lights, warm and lit.
  const blink = 0.65 + 0.35 * Math.sin(now * 4);
  for (let z = -hl; z <= hl; z += 50) {
    for (const x of [-hw - 3, hw + 3]) {
      const p = project(x, y + 1.2, z);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,196,92,${blink})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 0.9), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Windsock and the little terminal hut beside the strip.
  const sock = project(hw + 26, y + 9, -hl + 60);
  const sockBase = project(hw + 26, y, -hl + 60);
  if (sock && sockBase) {
    ctx.strokeStyle = "#e8e2d2"; ctx.lineWidth = 2;
    line(ctx, sockBase, sock);
    ctx.fillStyle = "#e2703a";
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y);
    ctx.lineTo(sock.x + sock.scale * 7, sock.y + sock.scale * 1.6);
    ctx.lineTo(sock.x, sock.y + sock.scale * 3.2);
    ctx.fill();
  }
  drawHut(ctx, project, -hw - 34, y, -40, 16, 7, "#b8543e", "#f2e3c2");
  drawHut(ctx, project, -hw - 40, y, 30, 12, 6, "#7c4a32", "#e8d9b8");
}

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
}
function line(ctx, a, b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
function quad(ctx, project, x1, y, z1, x2, z2) {
  const pts = [[x1, z1], [x2, z1], [x2, z2], [x1, z2]].map(([x, z]) => project(x, y, z));
  if (pts.some(p => !p)) return;
  poly(ctx, pts); ctx.fill();
}

function drawHut(ctx, project, x, y, z, size, height, roof, wall) {
  const a = project(x - size / 2, y, z), b = project(x + size / 2, y, z);
  const c = project(x + size / 2, y + height, z), d = project(x - size / 2, y + height, z);
  const peak = project(x, y + height * 1.55, z);
  if (!a || !b || !c || !d || !peak) return;
  ctx.fillStyle = wall; poly(ctx, [a, b, c, d]); ctx.fill();
  ctx.fillStyle = roof; poly(ctx, [d, c, peak]); ctx.fill();
  ctx.fillStyle = "rgba(255,214,130,0.95)"; // lit window
  const win = project(x, y + height * 0.45, z);
  if (win) ctx.fillRect(win.x - win.scale * 1.2, win.y - win.scale * 1.2, win.scale * 2.4, win.scale * 2.4);
}

// The gold target ring: a fat glowing torus facing the route.
export function drawRing(ctx, project, leg, now, active) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    pts.push(project(leg.x + Math.cos(a) * leg.radius,
                     leg.y + Math.sin(a) * leg.radius, leg.z));
  }
  if (pts.some(p => !p)) return;
  const pulse = 0.75 + 0.25 * Math.sin(now * 3);
  ctx.lineCap = "round";
  for (const [width, style] of [[26, `rgba(255,170,60,${0.30 * pulse})`],
                                [11, active ? "#ffc44d" : "#c9a86a"],
                                [4, "#fff0c0"]]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = Math.max(2, pts[0].scale * width * 0.22);
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
  }
  // Pennant flags around the rim so it reads at a glance when shrunk.
  for (let i = 0; i < 8; i++) {
    const p = pts[i * 5];
    ctx.fillStyle = i % 2 ? "#e2703a" : "#2e7f86";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.scale * 6, p.y + p.scale * 2);
    ctx.lineTo(p.x, p.y + p.scale * 4.4);
    ctx.fill();
  }
}

export function drawDropTarget(ctx, project, leg, now) {
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const x = leg.x + Math.cos(a) * leg.radius, z = leg.z + Math.sin(a) * leg.radius;
    pts.push(project(x, Math.max(heightAt(x, z), 0) + 2, z));
  }
  if (pts.some(p => !p)) return;
  ctx.strokeStyle = `rgba(255,90,70,${0.7 + 0.3 * Math.sin(now * 5)})`;
  ctx.lineWidth = Math.max(2, pts[0].scale * 1.4);
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke();
  ctx.setLineDash([]);
  const c = project(leg.x, heightAt(leg.x, leg.z) + 26, leg.z);
  if (c) {
    ctx.fillStyle = "#fff3d0";
    ctx.font = `bold ${Math.max(13, c.scale * 9)}px Trebuchet MS`;
    ctx.textAlign = "center";
    ctx.fillText("✉ MAIL", c.x, c.y);
  }
}

export function drawVillageAndTrees(ctx, project, cam) {
  const near = (p, max) => Math.hypot(p.x - cam.x, p.z - cam.z) < max;
  for (const t of TREES) {
    if (!near(t, 2600)) continue;
    const base = project(t.x, t.y, t.z), top = project(t.x, t.y + 13 * t.scale, t.z);
    if (!base || !top) continue;
    const wdt = Math.max(1.5, base.scale * 4.4 * t.scale);
    ctx.fillStyle = "#5d4630";
    ctx.fillRect(base.x - wdt * 0.14, top.y + (base.y - top.y) * 0.55, wdt * 0.28, (base.y - top.y) * 0.45);
    ctx.fillStyle = "#3f7a44";
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(base.x - wdt, base.y - (base.y - top.y) * 0.35);
    ctx.lineTo(base.x + wdt, base.y - (base.y - top.y) * 0.35);
    ctx.fill();
  }
  for (const r of ROCKS) {
    if (!near(r, 1800)) continue;
    const p = project(r.x, r.y + 2, r.z);
    if (!p) continue;
    ctx.fillStyle = "#7d7468";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.max(2, p.scale * 4 * r.scale), Math.max(1.4, p.scale * 2.4 * r.scale), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const hs of HOUSES) {
    if (!near(hs, 3200)) continue;
    drawHut(ctx, project, hs.x, hs.y, hs.z, 13 * hs.scale, 6.5 * hs.scale,
            hs.turn > 1.6 ? "#b8543e" : "#8a5a3b", "#f0e0bc");
  }
  // Lighthouse: striped tower, lit lamp, sweeping beam.
  const baseY = heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const foot = project(LIGHTHOUSE.x, baseY, LIGHTHOUSE.z);
  const head = project(LIGHTHOUSE.x, baseY + 52, LIGHTHOUSE.z);
  if (foot && head) {
    const wdt = Math.max(3, foot.scale * 7);
    for (let i = 0; i < 5; i++) {
      const y1 = foot.y + (head.y - foot.y) * (i / 5);
      const y2 = foot.y + (head.y - foot.y) * ((i + 1) / 5);
      ctx.fillStyle = i % 2 ? "#f2ead8" : "#c6452e";
      ctx.fillRect(foot.x - wdt / 2, y2, wdt, y1 - y2 + 1);
    }
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(head.x, head.y - wdt * 0.4, wdt * 0.42, 0, Math.PI * 2); ctx.fill();
  }
  void VILLAGE;
}

export function drawClouds(ctx, project, cam, now) {
  for (const c of CLOUDS) {
    const x = c.x + ((now * 6) % 400);
    const p = project(x, c.y, c.z);
    if (!p || p.depth > 5200) continue;
    const r = c.scale * p.scale * 0.55;
    if (r < 4) continue;
    ctx.fillStyle = "rgba(255,246,230,0.82)";
    for (const [ox, oy, orad] of [[0, 0, 1], [-0.8, 0.16, 0.72], [0.85, 0.14, 0.78], [0.2, -0.3, 0.66]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * r, p.y + oy * r * 0.5, r * orad, r * orad * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(214,178,150,0.35)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + r * 0.22, r * 1.05, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  void cam;
}

export function drawCrate(ctx, project, crate) {
  if (!crate) return;
  const p = project(crate.x, crate.y, crate.z);
  if (!p) return;
  const s = Math.max(4, p.scale * 3.4);
  // Parachute canopy above the crate.
  ctx.fillStyle = "#e2703a";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - s * 2.1, s * 1.7, s * 0.75, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(60,44,30,0.8)"; ctx.lineWidth = 1.2;
  line(ctx, { x: p.x - s * 1.6, y: p.y - s * 2.1 }, p);
  line(ctx, { x: p.x + s * 1.6, y: p.y - s * 2.1 }, p);
  ctx.fillStyle = "#a9743f";
  ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = "#6e4a26"; ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.fillStyle = "#fff3d0";
  ctx.font = `bold ${s * 0.8}px Trebuchet MS`;
  ctx.textAlign = "center";
  ctx.fillText("✉", p.x, p.y + s * 0.3);
}
