// render-hud.js — everything the pilot reads: flight numbers, mission,
// warnings, menus. One job: make state legible at a glance, even shrunk.

import { headingDegrees, clamp } from "./flight-model.js";
import { currentLeg, relativeBearing, distanceTo } from "./missions.js";
import { roundRect } from "./render-plane.js";

export function drawHud(ctx, w, h, plane, route, now) {
  drawFlightNumbers(ctx, plane);
  drawMissionCard(ctx, w, plane, route);
  drawStores(ctx, w, plane, route);
  drawWarnings(ctx, w, h, plane, now);
  if (route.banner && now < route.bannerUntil) drawBanner(ctx, w, h, route.banner);
  ctx.fillStyle = "rgba(255,243,208,0.85)";
  ctx.font = "13px Trebuchet MS"; ctx.textAlign = "left";
  ctx.fillText("W/S throttle · ←→ bank · SPACE drop · C camera",
               16, h - 14);
}

// ALT / SPD / HDG — the three numbers the brief demands, big and mono.
function drawFlightNumbers(ctx, plane) {
  const rows = [
    ["ALT", `${Math.max(0, Math.round(plane.y))} m`],
    ["SPD", `${Math.round(plane.speed * 1.94)} kt`],
    ["HDG", `${String(headingDegrees(plane)).padStart(3, "0")}°`],
    ["V/S", `${plane.sinkRate >= 0 ? "+" : ""}${plane.sinkRate.toFixed(1)} m/s`],
  ];
  ctx.fillStyle = "rgba(18,26,38,0.72)";
  roundRect(ctx, 14, 14, 172, 118, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,92,0.45)"; ctx.lineWidth = 1.4;
  roundRect(ctx, 14, 14, 172, 118, 12); ctx.stroke();
  rows.forEach(([label, value], i) => {
    const y = 42 + i * 27;
    ctx.fillStyle = "#ffc44d";
    ctx.font = "bold 15px Trebuchet MS"; ctx.textAlign = "left";
    ctx.fillText(label, 28, y);
    ctx.fillStyle = "#fff8e6";
    ctx.font = "bold 21px 'Courier New', monospace"; ctx.textAlign = "right";
    ctx.fillText(value, 172, y);
  });
}

function drawMissionCard(ctx, w, plane, route) {
  const leg = currentLeg(route);
  const cw = 430, x0 = (w - cw) / 2;
  ctx.fillStyle = "rgba(18,26,38,0.72)";
  roundRect(ctx, x0, 14, cw, 74, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,92,0.45)"; ctx.lineWidth = 1.4;
  roundRect(ctx, x0, 14, cw, 74, 12); ctx.stroke();
  // Bearing arrow to the objective.
  const bearing = relativeBearing(plane, leg);
  ctx.save();
  ctx.translate(x0 + 40, 51);
  ctx.rotate(bearing);
  ctx.fillStyle = "#ffc44d";
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(9, 10); ctx.lineTo(0, 4); ctx.lineTo(-9, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd98a";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.fillText(`ROUTE ${route.lap} · LEG ${route.leg + 1}/4 · ${Math.round(distanceTo(plane, leg))} m`, x0 + 68, 38);
  ctx.fillStyle = "#fff8e6";
  ctx.font = "bold 20px Trebuchet MS";
  ctx.fillText(leg.title, x0 + 68, 62);
  ctx.fillStyle = "rgba(255,243,208,0.85)";
  ctx.font = "13.5px Trebuchet MS";
  ctx.fillText(leg.hint, x0 + 68, 81);
  // Leg pips.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < route.leg ? "#9fe8a8" : i === route.leg ? "#ffc44d" : "rgba(255,255,255,0.3)";
    ctx.beginPath(); ctx.arc(x0 + cw - 84 + i * 20, 32, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStores(ctx, w, plane, route) {
  const x0 = w - 196;
  ctx.fillStyle = "rgba(18,26,38,0.72)";
  roundRect(ctx, x0, 14, 182, 118, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,92,0.45)"; ctx.lineWidth = 1.4;
  roundRect(ctx, x0, 14, 182, 118, 12); ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd98a"; ctx.font = "bold 13px Trebuchet MS";
  ctx.fillText("SCORE", x0 + 14, 38);
  ctx.fillStyle = "#fff8e6"; ctx.font = "bold 22px 'Courier New', monospace";
  ctx.textAlign = "right";
  ctx.fillText(String(route.score), x0 + 168, 40);
  bar(ctx, x0 + 14, 56, 154, "FUEL", plane.fuel, plane.fuel < 22 ? "#ff7a5c" : "#9fe8a8");
  bar(ctx, x0 + 14, 88, 154, "HULL", plane.hull, plane.hull < 35 ? "#ff7a5c" : "#a8e6ff");
}

function bar(ctx, x, y, w, label, value, colour) {
  ctx.fillStyle = "#ffd98a"; ctx.font = "bold 12px Trebuchet MS"; ctx.textAlign = "left";
  ctx.fillText(label, x, y - 4);
  ctx.textAlign = "right"; ctx.fillStyle = "#fff8e6";
  ctx.fillText(`${Math.round(value)}%`, x + w, y - 4);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, x, y, w, 10, 5); ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x, y, w * clamp(value / 100, 0, 1), 10, 5); ctx.fill();
}

function drawWarnings(ctx, w, h, plane, now) {
  const warnings = [];
  if (plane.stallWarning) warnings.push(["STALL — nose down, add power", "#ff5040"]);
  if (plane.overspeed) warnings.push(["OVERSPEED — airframe straining", "#ff9040"]);
  if (plane.fuel <= 0) warnings.push(["ENGINE STARVED — glide her home", "#ff5040"]);
  else if (plane.fuel < 22) warnings.push(["LOW FUEL — land to refuel", "#ffc44d"]);
  if (plane.hull < 35 && !plane.crashed) warnings.push(["HULL CRITICAL — land gently", "#ff7a5c"]);
  warnings.forEach(([text, colour], i) => {
    if (Math.floor(now * 2.4) % 2 && i === 0) return; // blink the worst one
    ctx.font = "bold 19px Trebuchet MS"; ctx.textAlign = "center";
    const tw = ctx.measureText(text).width + 34;
    ctx.fillStyle = "rgba(30,14,10,0.78)";
    roundRect(ctx, (w - tw) / 2, h * 0.20 + i * 36, tw, 30, 9); ctx.fill();
    ctx.fillStyle = colour;
    ctx.fillText(text, w / 2, h * 0.20 + i * 36 + 21);
  });
}

function drawBanner(ctx, w, h, text) {
  ctx.font = "bold 24px Trebuchet MS"; ctx.textAlign = "center";
  const tw = ctx.measureText(text).width + 48;
  ctx.fillStyle = "rgba(20,44,40,0.85)";
  roundRect(ctx, (w - tw) / 2, h * 0.30, tw, 42, 12); ctx.fill();
  ctx.strokeStyle = "#9fe8a8"; ctx.lineWidth = 1.6;
  roundRect(ctx, (w - tw) / 2, h * 0.30, tw, 42, 12); ctx.stroke();
  ctx.fillStyle = "#eaffea";
  ctx.fillText(text, w / 2, h * 0.30 + 29);
}

export function drawTitle(ctx, w, h, now) {
  ctx.fillStyle = "rgba(16,24,40,0.45)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffc44d";
  ctx.font = "bold 17px Trebuchet MS";
  ctx.fillText("✉  T H E   A R C H I P E L A G O   M A I L   R U N  ✉", w / 2, h * 0.24);
  ctx.fillStyle = "#fff8e6";
  ctx.font = "bold 92px Georgia, serif";
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillText("Sky Post", w / 2, h * 0.38);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.font = "20px Trebuchet MS"; ctx.fillStyle = "#ffe9bd";
  ctx.fillText("Thread the ring · drop the mail · photograph the lighthouse · land her home", w / 2, h * 0.45);
  ctx.font = "16.5px Trebuchet MS"; ctx.fillStyle = "rgba(255,243,208,0.92)";
  const lines = [
    "W / S or mouse wheel — throttle      ← → or mouse — bank and turn",
    "↑ push / ↓ pull — pitch      SPACE or click — drop the crate",
    "C — chase / cockpit camera      P — pause      R — restart the sortie",
    "Fuel burns with throttle. Hard arrivals cost hull. Landing refuels and patches.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.53 + i * 27));
  if (Math.floor(now * 1.6) % 2 === 0) {
    ctx.fillStyle = "#ffc44d"; ctx.font = "bold 24px Trebuchet MS";
    ctx.fillText("Press ENTER to roll", w / 2, h * 0.72);
  }
}

export function drawCrash(ctx, w, h, plane, route) {
  ctx.fillStyle = "rgba(26,12,10,0.62)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff7a5c"; ctx.font = "bold 54px Georgia, serif";
  ctx.fillText("Down in the archipelago", w / 2, h * 0.36);
  ctx.fillStyle = "#fff3d0"; ctx.font = "21px Trebuchet MS";
  ctx.fillText(plane.crashReason, w / 2, h * 0.44);
  ctx.font = "17px Trebuchet MS"; ctx.fillStyle = "rgba(255,243,208,0.9)";
  ctx.fillText(`Score ${route.score} · routes flown ${route.lap} · mail delivered ${route.drops} · photos ${route.photos}`,
               w / 2, h * 0.52);
  ctx.fillStyle = "#ffc44d"; ctx.font = "bold 22px Trebuchet MS";
  ctx.fillText("Press R to fly again", w / 2, h * 0.62);
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = "rgba(16,24,40,0.5)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff8e6"; ctx.font = "bold 44px Georgia, serif";
  ctx.fillText("Paused — kettle on", w / 2, h * 0.46);
  ctx.fillStyle = "#ffc44d"; ctx.font = "bold 19px Trebuchet MS";
  ctx.fillText("Press P to fly on", w / 2, h * 0.54);
}
