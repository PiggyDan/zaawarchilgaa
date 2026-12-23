import { AXLES, BODIES, ROAD_LOOP, WHEEL_RADIUS } from "./truckModel.js";

/** Cruising speed in metres per second, and the time taken to reach it. */
const CRUISE = 12;
const PULL_AWAY = 7;

const wave = (at, length, phase = 0) => Math.sin((at / length) * Math.PI * 2 + phase);

/** Height of the suspension over the road at a point along the journey. */
const ride = (s) => 0.021 * wave(s, 23) + 0.011 * wave(s, 9.7, 1.3) + 0.005 * wave(s, 4.3, 0.4);
/** Drift within the lane. Every axle follows the same path, one after another. */
const steer = (s) => 0.13 * wave(s, 170) + 0.05 * wave(s, 71, 2.1);
const bump = (s) => 0.005 * wave(s, 2.9) + 0.003 * wave(s, 1.7, 0.8);

/**
 * The truck's journey. `step` advances it and returns everything the renderer
 * needs for one frame. Positions come from distance travelled, so the wheels
 * roll without slipping and a bump reaches the tractor first, then each
 * trailer in turn.
 */
export function createDrive() {
  let elapsed = 0;
  let distance = 0;

  return function step(seconds) {
    elapsed += seconds;
    const t = Math.min(1, elapsed / PULL_AWAY);
    const pace = t * t * (3 - 2 * t);
    // 1 at the strongest moment of pulling away, 0 when cruising.
    const pull = 4 * t * (1 - t);
    const moved = CRUISE * pace * seconds;
    distance += moved;

    const poses = BODIES.map(({ front, rear, soft, squat }) => {
      const lift = (x) => ride(distance + x) * pace * soft;
      const shake = soft > 1 ? 0.004 * Math.sin(elapsed * 13) * pace : 0;
      return {
        heave: [lift(front) + shake + squat * pull, lift(rear) + shake - squat * 0.7 * pull],
        sway: [steer(distance + front) * pace, steer(distance + rear) * pace],
        roll: 0.0035 * wave(distance + rear, 31) * pace * soft
      };
    });

    return {
      travel: distance % ROAD_LOOP,
      spin: (distance / WHEEL_RADIUS) % (Math.PI * 2),
      // Rotation during this frame, which the renderer smears as motion blur.
      sweep: Math.min(moved / WHEEL_RADIUS, 0.9),
      pace,
      // The truck gains on the camera as it pulls away, then holds station.
      advance: -0.8 * (1 - pace) + 0.2 * Math.sin(elapsed / 5) * pace,
      poses,
      axles: AXLES.map((x) => [bump(distance + x) * pace, steer(distance + x) * pace]),
      elapsed
    };
  };
}

/** The parked truck, for reduced motion and the exported stills. */
export const PARKED = {
  travel: 0,
  spin: 0.3,
  sweep: 0,
  pace: 0,
  advance: 0,
  poses: BODIES.map(() => ({ heave: [0, 0], sway: [0, 0], roll: 0 })),
  axles: AXLES.map(() => [0, 0]),
  elapsed: 0
};
