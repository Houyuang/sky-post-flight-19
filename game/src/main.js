// main.js — Sky Post game loop and state machine.
// One job: wire input, flight model, missions, rendering and audio together.

import { newPlane, stepFlight } from "./flight-model.js";
import { newRouteState, stepMissions, releaseCrate, currentLeg } from "./missions.js";
import { makeInput } from "./input.js";
import { makeAudio } from "./audio.js";
import {
  makeCamera, projector, drawSky, drawTerrain, drawRunway, drawRing,
  drawDropTarget, drawVillageAndTrees, drawClouds, drawCrate,
} from "./render-scene.js";
import { drawAircraft, drawInstruments } from "./render-plane.js";
import { drawHud, drawTitle, drawCrash, drawPaused } from "./render-hud.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const input = makeInput(canvas);
const audio = makeAudio();

let plane = newPlane();
let route = newRouteState();
let mode = "title";           // title | flying | paused | crashed
let view = "chase";           // chase | cockpit
let last = performance.now();
let shake = 0;

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.6);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener("resize", resize);
resize();
document.getElementById("boot").remove();

function restart() {
  plane = newPlane();
  route = newRouteState();
  mode = "flying";
  shake = 0;
}

function handleEvents(flightEvents, missionEvents) {
  for (const e of flightEvents) {
    if (e === "crash") { mode = "crashed"; shake = 16; audio.thud(); }
    if (e.startsWith("damage")) { shake = Math.max(shake, 7); audio.thud(); }
    if (e === "landed-strip" || e === "landed-field") audio.splash();
    if (e === "stall") audio.warning();
  }
  for (const e of missionEvents) {
    if (e === "leg-complete" || e === "crate-hit") audio.chime();
    if (e === "photo") audio.shutter();
    if (e === "crate-miss") audio.splash();
  }
}

function step(dt, now) {
  if (input.take("Enter") || input.take("NumpadEnter")) {
    audio.start();
    if (mode === "title") mode = "flying";
  }
  if (input.take("KeyR")) { audio.start(); restart(); }
  if (input.take("KeyC")) view = view === "chase" ? "cockpit" : "chase";
  if (input.take("KeyP") && (mode === "flying" || mode === "paused")) {
    mode = mode === "flying" ? "paused" : "flying";
  }
  if (mode !== "flying") return;
  if (input.take("Space") || input.take("MouseDrop")) {
    audio.start();
    if (currentLeg(route).kind === "drop") releaseCrate(route, plane);
  }
  const controls = input.read();
  if (input.anyKey()) audio.start();
  const flightEvents = stepFlight(plane, controls, dt);
  const missionEvents = stepMissions(route, plane, flightEvents, dt, now);
  handleEvents(flightEvents, missionEvents);
  audio.update(plane);
}

function render(now) {
  const w = canvas.width, h = canvas.height;
  const cam = makeCamera(plane, view);
  const project = projector(cam, w, h);
  ctx.save();
  if (shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.88;
  }
  drawSky(ctx, w, h, cam, now);
  drawTerrain(ctx, w, h, cam, project);
  drawRunway(ctx, project, now);
  const leg = currentLeg(route);
  if (leg.kind === "ring") drawRing(ctx, project, leg, now, true);
  if (leg.kind === "drop") drawDropTarget(ctx, project, leg, now);
  if (leg.kind === "photo") {
    drawRing(ctx, project, { x: leg.x, y: 95, z: leg.z, radius: 60 }, now, true);
  }
  drawVillageAndTrees(ctx, project, cam);
  drawCrate(ctx, project, route.crate);
  drawClouds(ctx, project, cam, now);
  drawAircraft(ctx, w, h, plane, now, view);
  ctx.restore();
  drawInstruments(ctx, w, h, plane, view);
  drawHud(ctx, w, h, plane, route, now);
  if (mode === "title") drawTitle(ctx, w, h, now);
  if (mode === "paused") drawPaused(ctx, w, h);
  if (mode === "crashed") drawCrash(ctx, w, h, plane, route);
}

function frame(tms) {
  const now = tms / 1000;
  const dt = Math.min(0.05, (tms - last) / 1000 || 0.016);
  last = tms;
  step(dt, now);
  render(now);
  requestAnimationFrame(frame);
}

// Deterministic screenshot presets (?shot=cover|ring|drop|cockpit):
// real renders of the game's own code, posed mid-sortie for the dossier.
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  mode = "flying";
  plane.airborne = true;
  plane.throttle = 0.72;
  plane.fuel = 78; plane.hull = 92;
  route.score = 1250;
  if (shot === "cover") {
    // Final approach: runway ahead, gold ring above it, islands either side.
    plane.x = 55; plane.y = 132; plane.z = -860;
    plane.heading = -0.05; plane.pitch = -0.03; plane.roll = 0.16; plane.speed = 47;
    plane.sinkRate = -1.4;
    route.leg = 0;
    route.legs[0] = { ...route.legs[0], x: 8, y: 168, z: -330, radius: 52 };
  } else if (shot === "ring") {
    plane.x = -260; plane.y = 205; plane.z = 560;
    plane.heading = 0.42; plane.pitch = 0.05; plane.roll = -0.38; plane.speed = 56;
    plane.sinkRate = 2.8;
    route.leg = 0;
    route.legs[0] = { ...route.legs[0], x: 190, y: 228, z: 1320, radius: 54 };
  } else if (shot === "drop") {
    plane.x = 1050; plane.y = 285; plane.z = 1360;
    plane.heading = 0.68; plane.pitch = -0.02; plane.roll = 0.28; plane.speed = 44;
    plane.sinkRate = -0.9;
    route.leg = 1; route.score = 300;
    route.crate = { x: 1160, y: 165, z: 1740, vx: 8, vz: 10, vy: -7, spin: 1 };
  } else if (shot === "cockpit") {
    view = "cockpit";
    plane.x = 24; plane.y = 58; plane.z = -620;
    plane.heading = -0.04; plane.pitch = -0.015; plane.roll = 0.05; plane.speed = 39;
    plane.sinkRate = -2.2;
    plane.throttle = 0.34; route.leg = 3; route.score = 1200;
  }
  route.banner = "";
  const renderOnce = () => render(12.4);
  renderOnce();
  setInterval(renderOnce, 250);
} else {
  requestAnimationFrame(frame);
}
