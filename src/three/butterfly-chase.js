/** Click the butterfly: it follows the cursor, then flies back. Pure state, no 3D. */

export const FOLLOW_SECONDS = 5;
export const RETURN_SECONDS = 1.2;

export function createChase() {
  let elapsed = null;
  return {
    /** 'resting', 'following' or 'returning'. */
    get state() {
      if (elapsed === null) return 'resting';
      return elapsed < FOLLOW_SECONDS ? 'following' : 'returning';
    },
    /** Progress of the flight back, 0 to 1. */
    get returned() {
      return elapsed === null ? 0 : Math.max(0, (elapsed - FOLLOW_SECONDS) / RETURN_SECONDS);
    },
    /** Starts a chase. False if the butterfly is already flying. */
    start() {
      if (elapsed !== null) return false;
      elapsed = 0;
      return true;
    },
    update(dt) {
      if (elapsed === null) return;
      elapsed += dt;
      if (elapsed >= FOLLOW_SECONDS + RETURN_SECONDS) elapsed = null;
    },
  };
}
