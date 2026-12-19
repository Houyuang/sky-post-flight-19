// flight-model.js — how the mail plane flies: throttle, stall, fuel, damage.
// One job: step the aircraft state; it never draws and never reads keys.

import { heightAt, isOnRunway } from "./world.js";

export const LIMITS = {
  stallSpeed: 24,      // m/s — below this the nose drops on its own
  cruiseSpeed: 58,
  maxSpeed: 92,
  rotateSpeed: 30,     // takeoff rotation
  maxBank: 1.05,       // radians
  maxPitch: 0.52,
  fuelBurnFull: 0.55,  // % per second at full throttle
};

export function newPlane() {
  return {
    x: 0, y: 7.2, z: -240,          // lined up on the home runway, facing north
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0,
    fuel: 100, hull: 100,
    airborne: false, crashed: false, crashReason: "",
    sinkRate: 0, turnRate: 0, stallWarning: false, overspeed: false,
    gearDown: true, flare: 0,
  };
}

// controls: { pitch: -1..1 (pull up positive), roll: -1..1, throttleDelta }
export function stepFlight(p, controls, dt) {
  if (p.crashed) return [];
  const events = [];
  p.throttle = clamp(p.throttle + controls.throttleDelta * dt, 0, 1);
  if (p.fuel <= 0) { p.throttle = 0; }

  const authority = clamp(p.speed / 40, 0.25, 1.15); // controls bite with speed
  const targetRoll = controls.roll * LIMITS.maxBank;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.2);
  const pitchRate = controls.pitch * 0.55 * authority;
  p.pitch = clamp(p.pitch + pitchRate * dt, -LIMITS.maxPitch, LIMITS.maxPitch);
  if (controls.pitch === 0) p.pitch *= Math.pow(0.84, dt); // gentle settle to level

  // Coordinated turn: bank makes the turn, speed sets its radius.
  p.turnRate = p.airborne ? Math.tan(p.roll) * 9.81 / Math.max(p.speed, 18) : 0;
  p.heading = wrapAngle(p.heading + p.turnRate * dt);
  if (!p.airborne) p.heading += controls.roll * 0.25 * dt * clamp(p.speed / 20, 0, 1);

  // Energy: thrust pushes, drag and climbing bleed, diving pays back.
  const thrust = p.throttle * 26;
  const drag = 0.0038 * p.speed * p.speed + Math.abs(p.roll) * 2.2;
  const gravityAlongPath = -9.81 * Math.sin(p.pitch) * (p.airborne ? 1 : 0);
  p.speed = clamp(p.speed + (thrust - drag + gravityAlongPath) * dt, 0, 118);

  p.stallWarning = p.airborne && p.speed < LIMITS.stallSpeed + 5;
  if (p.airborne && p.speed < LIMITS.stallSpeed) {
    p.pitch = Math.max(p.pitch - dt * 0.9, -0.45); // nose drops: recover by diving
    events.push("stall");
  }
  p.overspeed = p.speed > LIMITS.maxSpeed;
  if (p.overspeed) p.hull = Math.max(0, p.hull - dt * 2.5); // airframe complains

  const vx = Math.sin(p.heading) * Math.cos(p.pitch) * p.speed;
  const vz = Math.cos(p.heading) * Math.cos(p.pitch) * p.speed;
  const vy = Math.sin(p.pitch) * p.speed;
  p.sinkRate = vy;
  p.x += vx * dt; p.z += vz * dt; p.y += vy * dt;
  if (p.airborne && p.speed < LIMITS.stallSpeed) {
    p.y -= (LIMITS.stallSpeed - p.speed) * 0.4 * dt; // wing stops holding her up
    p.sinkRate -= (LIMITS.stallSpeed - p.speed) * 0.4;
  }

  p.fuel = Math.max(0, p.fuel - dt * (0.06 + LIMITS.fuelBurnFull * p.throttle * p.throttle));

  const ground = Math.max(heightAt(p.x, p.z), 0);
  const clearance = p.y - ground;
  if (!p.airborne) {
    p.y = ground + 1.2;
    if (p.speed >= LIMITS.rotateSpeed && p.pitch > 0.06) {
      p.airborne = true; events.push("liftoff");
    }
    if (clearance < 1.0 && !isOnRunway(p.x, p.z) && p.speed > 34) {
      damage(p, 18, events, "rough ground at speed");
    }
  } else if (clearance <= 1.2) {
    events.push(...touchdown(p, ground));
  }
  if (p.hull <= 0 && !p.crashed) crash(p, "The airframe gave up.", events);
  return events;
}

// Landing quality is read from sink rate, bank, speed and surface — and the
// verdict says exactly which one hurt, so crashes read as what happened.
function touchdown(p, ground) {
  const events = [];
  const onStrip = isOnRunway(p.x, p.z);
  const aligned = Math.abs(wrapAngle(p.heading)) < 0.35 || Math.abs(wrapAngle(p.heading - Math.PI)) < 0.35;
  p.y = ground + 1.2;
  if (p.sinkRate < -9) { crash(p, "You drove her into the ground — sink rate too high.", events); return events; }
  if (Math.abs(p.roll) > 0.55) { crash(p, "A wingtip caught first. Wings level to land.", events); return events; }
  if (ground <= 0.5 && !onStrip) { crash(p, "Ditched in the sea. The mail is soggy.", events); return events; }
  if (!onStrip && p.speed > 40) { crash(p, "Touched down fast on rough ground and cartwheeled.", events); return events; }
  const firm = p.sinkRate < -4.5;
  if (firm) damage(p, 14, events, "firm arrival");
  if (!aligned && onStrip) damage(p, 8, events, "sideways on the strip");
  p.airborne = false;
  p.pitch = 0; p.roll *= 0.4;
  p.flare = firm ? 2 : 1;
  events.push(onStrip ? "landed-strip" : "landed-field");
  return events;
}

function damage(p, amount, events, why) {
  p.hull = Math.max(0, p.hull - amount);
  events.push("damage:" + why);
}

function crash(p, reason, events) {
  p.crashed = true; p.crashReason = reason; p.speed = 0; p.throttle = 0;
  events.push("crash");
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDegrees(p) {
  const deg = Math.round((p.heading * 180 / Math.PI) % 360);
  return (deg + 360) % 360;
}
