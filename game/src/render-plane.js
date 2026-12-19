// render-plane.js — the aircraft herself and her lit instrument panel.
// One job: draw a built-looking mail plane (chase or cockpit) and the gauges.

import { clamp, headingDegrees } from "./flight-model.js";

const CREAM = "#f4e8cf", TEAL = "#2e7f86", RUST = "#c95b33", DARK = "#26313d";

// Chase view: rear three-quarter, banking with the roll, prop a blurred disc.
export function drawAircraft(ctx, w, h, plane, now, view) {
  const cx = w / 2, cy = h * (view === "cockpit" ? 0.70 : 0.60);
  const s = h / 540;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(now * 7) * 1.6 * s);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(s, s);
  if (view === "cockpit") { drawCockpitNose(ctx, plane, now); ctx.restore(); return; }

  // Tailplane and fin first, behind the fuselage.
  ctx.fillStyle = TEAL;
  wingShape(ctx, -86, 34, -30, 22, 30, 22, 86, 34, 9);       // tailplane
  ctx.fillStyle = RUST;
  ctx.beginPath();                                            // fin
  ctx.moveTo(-7, 26); ctx.lineTo(0, -34); ctx.lineTo(9, 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.font = "bold 15px Trebuchet MS"; ctx.textAlign = "center";
  ctx.fillText("✉", 1, -8);

  // Main wing with dihedral, ailerons deflecting against the bank.
  const flex = Math.sin(now * 9) * 1.5;
  ctx.fillStyle = TEAL;
  wingShape(ctx, -238, 6 + flex, -34, -16, 34, -16, 238, 6 - flex, 26);
  ctx.fillStyle = "rgba(255,255,255,0.20)";
  wingShape(ctx, -238, 6 + flex, -34, -16, 34, -16, 238, 6 - flex, 7);
  const ail = plane.roll * 14;
  ctx.fillStyle = RUST;
  wingShape(ctx, -232, 24 + flex + ail, -120, 12 + ail * 0.4, -118, 20 + ail * 0.4, -230, 34 + flex + ail, 4);
  wingShape(ctx, 232, 24 - flex - ail, 120, 12 - ail * 0.4, 118, 20 - ail * 0.4, 230, 34 - flex - ail, 4);
  // Registration on the wing, readable in stills.
  ctx.fillStyle = "rgba(244,232,207,0.92)";
  ctx.font = "bold 21px Trebuchet MS";
  ctx.fillText("SP-19", -152, 12 + flex * 0.5);
  ctx.fillText("SKY POST", 152, 12 - flex * 0.5);
  // Nav lights: red left, green right, white tail strobe.
  lamp(ctx, -240, 8 + flex, "#ff5040", 5);
  lamp(ctx, 240, 8 - flex, "#46e08a", 5);
  if (now % 1.2 < 0.09) lamp(ctx, 0, 34, "#ffffff", 7);

  // Fuselage: tapered body, cheatline, mail door, exhausts.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, "#cdbb96");
  body.addColorStop(0.5, CREAM);
  body.addColorStop(1, "#b7a37e");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, 44);
  ctx.quadraticCurveTo(-38, -6, -20, -34);
  ctx.quadraticCurveTo(0, -48, 20, -34);
  ctx.quadraticCurveTo(38, -6, 30, 44);
  ctx.quadraticCurveTo(0, 56, -30, 44);
  ctx.fill();
  ctx.fillStyle = RUST;
  ctx.fillRect(-31, 16, 62, 9);
  ctx.strokeStyle = "rgba(38,49,61,0.55)"; ctx.lineWidth = 2;
  ctx.strokeRect(-17, -2, 34, 30);                            // mail door
  ctx.fillStyle = DARK;
  ctx.font = "bold 12px Trebuchet MS";
  ctx.fillText("MAIL", 0, 16);
  // Canopy glass with a sky reflection.
  const glass = ctx.createLinearGradient(0, -46, 0, -14);
  glass.addColorStop(0, "#bfe2f2"); glass.addColorStop(1, "#3d6d8c");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -30, 19, 15, 0, Math.PI, 0);
  ctx.quadraticCurveTo(0, -12, -19, -30);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-7, -36, 6, 3.4, -0.5, 0, Math.PI * 2); ctx.fill();
  // Fixed gear with spats, and a spinning prop disc seen edge-on from behind.
  ctx.fillStyle = DARK;
  for (const gx of [-46, 46]) {
    ctx.fillRect(gx - 3, 34, 6, 26);
    ctx.beginPath(); ctx.ellipse(gx, 64, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = TEAL;
    ctx.beginPath(); ctx.ellipse(gx, 58, 12, 9, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = DARK;
  }
  if (plane.throttle > 0.03) {
    ctx.fillStyle = `rgba(40,34,28,${0.07 + plane.throttle * 0.1})`;
    ctx.beginPath(); ctx.ellipse(0, -52, 58, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function wingShape(ctx, x1, y1, x2, y2, x3, y3, x4, y4, thick) {
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.lineTo(x4, y4 + thick); ctx.lineTo(x3, y3 + thick);
  ctx.lineTo(x2, y2 + thick); ctx.lineTo(x1, y1 + thick);
  ctx.closePath(); ctx.fill();
}
function lamp(ctx, x, y, colour, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
  g.addColorStop(0, colour); g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, Math.PI * 2); ctx.fill();
}

// Cockpit view: cowling, windscreen frame, wing roots at the edges.
function drawCockpitNose(ctx, plane, now) {
  ctx.fillStyle = TEAL;
  wingShape(ctx, -560, 66, -120, 6, 120, 6, 560, 66, 30);
  const cowl = ctx.createLinearGradient(-90, 0, 90, 0);
  cowl.addColorStop(0, "#a8906c"); cowl.addColorStop(0.5, CREAM); cowl.addColorStop(1, "#a8906c");
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(-92, 96); ctx.quadraticCurveTo(-80, -34, 0, -44);
  ctx.quadraticCurveTo(80, -34, 92, 96); ctx.closePath(); ctx.fill();
  ctx.fillStyle = RUST; ctx.fillRect(-88, 26, 176, 13);
  ctx.fillStyle = DARK;
  ctx.font = "bold 19px Trebuchet MS"; ctx.textAlign = "center";
  ctx.fillText("SKY POST · SP-19", 0, 62);
  if (plane.throttle > 0.03) {
    ctx.fillStyle = `rgba(40,34,28,${0.06 + plane.throttle * 0.09})`;
    ctx.beginPath(); ctx.ellipse(0, -58, 108, 10, 0, 0, Math.PI * 2); ctx.fill();
    const blade = (now * 40) % Math.PI;
    ctx.strokeStyle = "rgba(30,26,22,0.5)"; ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(blade) * -108, -58 + Math.sin(blade) * -10);
    ctx.lineTo(Math.cos(blade) * 108, -58 + Math.sin(blade) * 10);
    ctx.stroke();
  }
}

// The lit panel: attitude, airspeed, altimeter, compass, fuel, throttle.
export function drawInstruments(ctx, w, h, plane, view) {
  const pw = Math.min(w * 0.62, 640), ph = view === "cockpit" ? 118 : 96;
  const x0 = (w - pw) / 2, y0 = h - ph - 10;
  ctx.fillStyle = "rgba(24,30,40,0.92)";
  roundRect(ctx, x0, y0, pw, ph, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,92,0.5)"; ctx.lineWidth = 1.6;
  roundRect(ctx, x0, y0, pw, ph, 16); ctx.stroke();
  const cy = y0 + ph / 2 + 4, r = ph * 0.36;
  const xs = [0.11, 0.30, 0.50, 0.70, 0.87].map(t => x0 + pw * t);
  drawAttitude(ctx, xs[0], cy, r, plane);
  drawDial(ctx, xs[1], cy, r, "KNOTS", plane.speed * 1.94, 0, 200, "#ffd98a");
  drawDial(ctx, xs[2], cy, r, "ALT m", Math.max(0, plane.y), 0, 600, "#a8e6ff");
  drawCompass(ctx, xs[3], cy, r, plane);
  drawDial(ctx, xs[4], cy, r, "FUEL %", plane.fuel, 0, 100,
           plane.fuel < 22 ? "#ff7a5c" : "#9fe8a8");
  // Throttle quadrant on the panel's left edge.
  const tx = x0 + 14, ty = y0 + 14, th = ph - 28;
  ctx.fillStyle = "#12181f"; roundRect(ctx, tx, ty, 12, th, 6); ctx.fill();
  ctx.fillStyle = "#ffc44d";
  const fillH = th * plane.throttle;
  roundRect(ctx, tx, ty + th - fillH, 12, fillH, 6); ctx.fill();
  ctx.fillStyle = "#ffd98a"; ctx.font = "bold 10px Trebuchet MS"; ctx.textAlign = "center";
  ctx.fillText("THR", tx + 6, y0 + ph - 2);
}

function dialFace(ctx, x, y, r, label) {
  ctx.fillStyle = "#10161f";
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,217,138,0.75)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffd98a";
  ctx.font = `bold ${Math.max(9, r * 0.3)}px Trebuchet MS`;
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + r * 0.62);
}
function needle(ctx, x, y, r, angle, colour) {
  ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angle) * r * 0.18, y - Math.sin(angle) * r * 0.18);
  ctx.lineTo(x + Math.cos(angle) * r * 0.78, y + Math.sin(angle) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = "#f4e8cf";
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
}
function drawDial(ctx, x, y, r, label, value, lo, hi, colour) {
  dialFace(ctx, x, y, r, label);
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = "rgba(244,232,207,0.8)"; ctx.lineWidth = i % 5 ? 1.4 : 2.6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
    ctx.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    ctx.stroke();
  }
  const t = clamp((value - lo) / (hi - lo), 0, 1);
  needle(ctx, x, y, r, Math.PI * 0.75 + t * Math.PI * 1.5, colour);
  ctx.fillStyle = "#fff3d0";
  ctx.font = `bold ${Math.max(11, r * 0.42)}px "Courier New", monospace`;
  ctx.fillText(String(Math.round(value)), x, y + r * 0.16);
}
function drawAttitude(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch, -0.6, 0.6) * r * 1.5;
  ctx.fillStyle = "#5f97c4"; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = "#8a6a44"; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = "#fff3d0"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,217,138,0.75)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ffc44d"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.16, y); ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.55, y);
  ctx.stroke();
  ctx.fillStyle = "#ffd98a"; ctx.font = `bold ${Math.max(9, r * 0.3)}px Trebuchet MS`;
  ctx.textAlign = "center"; ctx.fillText("ATT", x, y + r * 0.78);
}
function drawCompass(ctx, x, y, r, plane) {
  dialFace(ctx, x, y, r, "HDG");
  const deg = headingDegrees(plane);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-plane.heading);
  ctx.fillStyle = "#f4e8cf"; ctx.font = `bold ${Math.max(10, r * 0.38)}px Trebuchet MS`;
  ctx.textAlign = "center";
  for (const [label, a] of [["N", 0], ["E", Math.PI / 2], ["S", Math.PI], ["W", -Math.PI / 2]]) {
    ctx.fillText(label, Math.sin(a) * r * 0.76, -Math.cos(a) * r * 0.76 + r * 0.13);
  }
  ctx.restore();
  ctx.fillStyle = "#ffc44d";
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.98); ctx.lineTo(x - 5, y - r * 0.78); ctx.lineTo(x + 5, y - r * 0.78);
  ctx.fill();
  ctx.fillStyle = "#fff3d0";
  ctx.font = `bold ${Math.max(11, r * 0.42)}px "Courier New", monospace`;
  ctx.fillText(String(deg).padStart(3, "0") + "°", x, y + r * 0.22);
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
