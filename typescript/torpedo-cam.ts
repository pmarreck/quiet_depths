// The camera holds briefly after a followed shot detonates or runs out.
export const HOLD_SECONDS = 4;

type Point = {x: number; y: number; depth: number};
type Shot = Point & {id: number; owner: string};
export interface FollowState {
  follow: number | null;
  last: Point | null;
  lostAt: number | null;
}

export const torpedoCamActive = (d: {orbitCamera: boolean; torpedoCam: boolean}) => d.orbitCamera && d.torpedoCam;

export function followFocus(state: FollowState, projectiles: readonly Shot[], time: number): {state: FollowState; focus: Point | null} {
  if (state.follow === null) return {state, focus: null};
  const shot = projectiles.find(p => p.id === state.follow);
  if (shot) {
    const last = {x: shot.x, y: shot.y, depth: shot.depth};
    return {state: {follow: state.follow, last, lostAt: null}, focus: last};
  }
  const lostAt = state.lostAt ?? time;
  if (state.last && time - lostAt < HOLD_SECONDS) return {state: {...state, lostAt}, focus: state.last};
  return {state: {follow: null, last: null, lostAt: null}, focus: null};
}
