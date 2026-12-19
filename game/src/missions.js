// missions.js — the mail route: four different goals per sortie.
// One job: own the objective sequence, the falling crate, and the score.

import { VILLAGE, LIGHTHOUSE, heightAt } from "./world.js";
import { wrapAngle } from "./flight-model.js";

// Each leg asks for different flying: climb discipline, drop timing,
// a low slow pass, then a proper landing. Routes shift a little each lap.
export function makeRoute(lap) {
  const sway = (lap % 3 - 1) * 260;
  return [
    { kind: "ring",  title: "Thread the harbour ring",
      hint: "Climb through the gold ring north of the field",
      x: sway, y: 190, z: 1150, radius: 46, points: 300 },
    { kind: "drop",  title: "Drop the mail on Brine Village",
      hint: "Line up over the village, press SPACE to release the crate",
      x: VILLAGE.x, y: 0, z: VILLAGE.z, radius: 150, points: 500 },
    { kind: "photo", title: "Photograph the lighthouse",
      hint: "Low pass: below 150 m within sight of the light",
      x: LIGHTHOUSE.x, y: 120, z: LIGHTHOUSE.z, radius: 320, points: 400 },
    { kind: "land",  title: "Bring her home",
      hint: "Land on the home runway — gentle sink, wings level",
      x: 0, y: 6, z: 0, radius: 320, points: 600 },
  ];
}

export function newRouteState() {
  return { lap: 1, leg: 0, legs: makeRoute(1), score: 0, clock: 0,
           crate: null, banner: "", bannerUntil: 0, drops: 0, photos: 0 };
}

export function currentLeg(route) { return route.legs[route.leg]; }

// Bearing from the plane to the objective, relative to the nose (for the arrow).
export function relativeBearing(plane, leg) {
  const world = Math.atan2(leg.x - plane.x, leg.z - plane.z);
  return wrapAngle(world - plane.heading);
}
export function distanceTo(plane, leg) {
  return Math.hypot(leg.x - plane.x, leg.z - plane.z);
}

export function releaseCrate(route, plane) {
  if (route.crate) return false;
  route.crate = {
    x: plane.x, y: plane.y - 2, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.92,
    vz: Math.cos(plane.heading) * plane.speed * 0.92,
    vy: 0, spin: 0,
  };
  return true;
}

// Returns event strings: "leg-complete", "crate-hit", "crate-miss", "photo".
export function stepMissions(route, plane, flightEvents, dt, now) {
  const events = [];
  route.clock += dt;
  const leg = currentLeg(route);

  if (route.crate) {
    const c = route.crate;
    c.vy -= 9.81 * dt;
    c.vx *= Math.pow(0.35, dt); c.vz *= Math.pow(0.35, dt); // parachute drag
    if (c.vy < -11) c.vy = -11;
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.spin += dt * 2;
    const ground = Math.max(heightAt(c.x, c.z), 0);
    if (c.y <= ground + 1) {
      const miss = Math.hypot(c.x - leg.x, c.z - leg.z);
      if (leg.kind === "drop" && miss <= leg.radius) {
        route.drops++; completeLeg(route, now, "Mail delivered — the village cheers!");
        events.push("crate-hit", "leg-complete");
      } else {
        route.banner = miss <= leg.radius * 2
          ? "So close — the crate landed in the shallows. Another is loaded."
          : "The crate is lost to the sea. Another is loaded.";
        route.bannerUntil = now + 4;
        events.push("crate-miss");
      }
      route.crate = null;
    }
  }

  if (!plane.airborne && leg.kind !== "land") return events;

  if (leg.kind === "ring") {
    const d = Math.hypot(plane.x - leg.x, plane.y - leg.y, plane.z - leg.z);
    if (d < leg.radius) {
      completeLeg(route, now, "Clean through the ring!");
      events.push("leg-complete");
    }
  } else if (leg.kind === "photo") {
    const d = distanceTo(plane, leg);
    if (d < leg.radius && plane.y < 150 && plane.y > 35) {
      route.photos++;
      completeLeg(route, now, "Shutter clicked — postcard perfect.");
      events.push("photo", "leg-complete");
    }
  } else if (leg.kind === "land" && flightEvents.includes("landed-strip")) {
    plane.fuel = 100;
    plane.hull = Math.min(100, plane.hull + 45);
    completeLeg(route, now, "Home. Refuelled, patched, next route loaded.");
    events.push("leg-complete", "refuelled");
  }
  return events;
}

function completeLeg(route, now, message) {
  const leg = currentLeg(route);
  const timeBonus = Math.max(0, 200 - Math.floor(route.clock) * 2);
  route.score += leg.points + (route.leg === 3 ? timeBonus : 0);
  route.banner = message;
  route.bannerUntil = now + 4.5;
  route.leg++;
  if (route.leg >= route.legs.length) {
    route.lap++;
    route.leg = 0;
    route.legs = makeRoute(route.lap);
    route.clock = 0;
  }
}
