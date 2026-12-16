// Guard brains: patrol, suspicion, investigation, chase, and the
// twelve special rules. Detection is a meter, not a switch — a
// glimpse raises alert, breaking the stare lets it cool, and only a
// full meter (or a hound's teeth) ends the night. That recovery
// window is the heart of the game.

import { T, angleDiff, concealment, hasLineOfSight, isWalkBlocked, tileAt } from './world.js';

export const ALERT_SUSPICIOUS = 35;
export const ALERT_FULL = 100;

// Can this guard see the player right now, and how strongly (0..1)?
export function sightStrength(guard, player, world, disguised, inSmoke) {
  const type = guard.type;
  if (guard.blindT > 0 || inSmoke) return 0;
  if (type.id === 'sleepy' && isAsleep(guard)) return 0;
  const dx = player.x - guard.x, dy = player.y - guard.y;
  const dist = Math.hypot(dx, dy);
  let range = type.vision;
  if (player.sneaking) range *= 0.78;
  if (dist > range) return 0;
  const facing = Math.abs(angleDiff(Math.atan2(dy, dx), guard.angle));
  const close = dist < 44; // peripheral awareness at arm's length
  if (facing > type.fov / 2 && !close) return 0;
  const overShelves = type.id === 'drone' || type.id === 'wraith';
  if (!hasLineOfSight(world.grid, guard.x, guard.y, player.x, player.y, overShelves))
    return 0;

  let strength = 1 - dist / range;                 // nearer = surer
  strength *= 0.45 + 0.55 * (1 - facing / (type.fov / 2 + 0.001));
  let hide = concealment(world.grid, player.x, player.y, world.lamps);
  if (type.id === 'lantern') hide = Math.min(hide, 0.12);   // burns shadow away
  if (type.id === 'hound') hide *= 0.35;                    // smells through ferns
  strength *= 1 - hide;
  if (disguised) {
    // Staff coat fools everyone except an Inspector up close.
    if (type.id === 'inspector' && dist < 92) strength *= 1.15;
    else strength *= 0.06;
  }
  if (player.sprinting) strength *= 1.35;
  if (player.sneaking) strength *= 0.55;
  return Math.max(0, Math.min(1.4, strength));
}

export function isAsleep(guard) {
  return guard.type.id === 'sleepy' && (guard.stateT % 11) > 7;
}

// Noise: sprinting feet, pebble clatter, decoy perfume. Returns the
// guards who heard it (listeners hear far, cameras not at all).
export function hearNoise(guards, x, y, radius) {
  const heard = [];
  for (const g of guards) {
    if (g.blindT > 0 && g.type.id !== 'listener') { /* still hears */ }
    const reach = Math.max(radius, g.type.hearing * (radius / 110));
    if (Math.hypot(g.x - x, g.y - y) <= reach && g.type.hearing > 0) heard.push(g);
  }
  return heard;
}

function steerToward(guard, tx, ty, speed, dt, world) {
  const dx = tx - guard.x, dy = ty - guard.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return true;
  const want = Math.atan2(dy, dx);
  guard.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, angleDiff(want, guard.angle)));
  const step = speed * dt;
  const nx = guard.x + Math.cos(guard.angle) * step;
  const ny = guard.y + Math.sin(guard.angle) * step;
  const ghostly = guard.type.id === 'wraith' || guard.type.id === 'drone';
  if (ghostly) {
    if (tileAt(world.grid, nx, ny) !== T.WALL) { guard.x = nx; guard.y = ny; }
  } else if (!isWalkBlocked(world.grid, nx, ny, 10)) {
    guard.x = nx; guard.y = ny;
  } else if (!isWalkBlocked(world.grid, nx, guard.y, 10)) {
    guard.x = nx;
  } else if (!isWalkBlocked(world.grid, guard.x, ny, 10)) {
    guard.y = ny;
  } else {
    guard.angle += 1.9 * dt; // shuffle around the shelf end
  }
  guard.stepPhase += dt * speed * 0.09;
  return dist < 18;
}

// One guard, one tick. ctx: {player, world, disguised, inSmoke,
// ghostMode, onSpotted(guard), onCaught(guard), onShout(guard)}
export function updateGuard(guard, dt, ctx) {
  const { player, world } = ctx;
  const type = guard.type;
  guard.stateT += dt;
  if (guard.blindT > 0) guard.blindT -= dt;

  const sight = sightStrength(guard, player, world, ctx.disguised, ctx.inSmoke);
  if (sight > 0.02) {
    const rate = 26 + sight * 95;                  // full stare ≈ 0.8–2.5 s
    guard.alert = Math.min(ALERT_FULL, guard.alert + rate * dt);
    guard.lastSeen = { x: player.x, y: player.y };
    if (guard.alert >= ALERT_FULL && guard.state !== 'chase') {
      guard.state = 'chase';
      ctx.onSpotted(guard);
      if (type.id === 'captain') ctx.onShout(guard);
      if (type.id === 'twin') ctx.onTwinAlert(guard);
      if (type.id === 'camera') ctx.onCameraAlarm(guard);
    } else if (guard.alert >= ALERT_SUSPICIOUS && guard.state === 'patrol') {
      guard.state = 'suspicious';
    }
  } else {
    const cool = guard.state === 'chase' ? 7 : 16;
    guard.alert = Math.max(0, guard.alert - cool * dt);
    if (guard.state === 'chase' && guard.alert < 55) guard.state = 'search';
    if (guard.state === 'search' && guard.alert < 12) guard.state = 'patrol';
    if (guard.state === 'suspicious' && guard.alert < 8) guard.state = 'patrol';
  }

  const asleep = isAsleep(guard);
  switch (guard.state) {
    case 'patrol': {
      if (asleep) break;
      if (type.id === 'sentry' || type.id === 'camera') {
        const sweep = type.id === 'camera' ? 0.55 : 0.95;
        const speed = type.id === 'camera' ? 0.42 : 0.62;
        guard.angle = guard.baseAngle + Math.sin(guard.stateT * speed) * sweep;
      } else if (guard.pauseT > 0) {
        guard.pauseT -= dt;
        guard.angle += Math.sin(guard.stateT * 1.3) * 0.35 * dt;
      } else {
        const wp = guard.waypoints[guard.wpIndex];
        if (steerToward(guard, wp.x, wp.y, type.speed, dt, world)) {
          guard.wpIndex = (guard.wpIndex + 1) % guard.waypoints.length;
          guard.pauseT = 0.7 + (guard.id % 3) * 0.5;
        }
      }
      break;
    }
    case 'suspicious': {
      if (guard.lastSeen) {
        const want = Math.atan2(guard.lastSeen.y - guard.y, guard.lastSeen.x - guard.x);
        guard.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, angleDiff(want, guard.angle)));
      }
      break;
    }
    case 'investigate': {
      if (guard.investigateAt &&
          steerToward(guard, guard.investigateAt.x, guard.investigateAt.y,
            type.speed * 1.15, dt, world)) {
        guard.state = 'search';
        guard.alert = Math.max(guard.alert, 30);
      }
      break;
    }
    case 'search': {
      if (guard.lastSeen) {
        if (steerToward(guard, guard.lastSeen.x, guard.lastSeen.y,
            type.speed * 1.05, dt, world)) {
          guard.angle += 1.7 * dt;                 // look around the spot
          guard.lastSeen = null;
        }
      } else {
        guard.angle += 1.4 * dt;
      }
      break;
    }
    case 'chase': {
      const target = sight > 0.02 ? player : (guard.lastSeen ?? player);
      const chaseSpeed = type.speed * (type.id === 'hound' ? 1.12 : 1.32);
      if (type.speed > 0) steerToward(guard, target.x, target.y, chaseSpeed, dt, world);
      break;
    }
  }

  // Capture: a chasing guard's hand, or any guard you blunder into
  // while it is already suspicious. Cameras never grab.
  const dist = Math.hypot(player.x - guard.x, player.y - guard.y);
  if (type.id !== 'camera' && !asleep) {
    if (dist < 21 && (guard.state === 'chase' || guard.alert > 55)) ctx.onCaught(guard);
    else if (dist < 15 && guard.state !== 'patrol') ctx.onCaught(guard);
    else if (dist < 15 && type.id === 'hound') ctx.onCaught(guard);
  }
  return sight;
}

// Send a guard to look at a noise / decoy, unless it is already
// chasing you (then it knows better).
export function sendToInvestigate(guard, x, y, alertFloor = 38) {
  if (guard.state === 'chase' || guard.type.speed === 0) return false;
  guard.state = 'investigate';
  guard.investigateAt = { x, y };
  guard.lastSeen = { x, y };
  guard.alert = Math.max(guard.alert, alertFloor);
  return true;
}

export function guardMood(guard) {
  if (isAsleep(guard)) return 'Z';
  if (guard.blindT > 0) return '✦';
  if (guard.state === 'chase') return '!';
  if (guard.alert >= ALERT_SUSPICIOUS) return '?';
  if (guard.state === 'investigate' || guard.state === 'search') return '…';
  return '';
}
