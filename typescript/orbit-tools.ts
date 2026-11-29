// The orbit camera's controls: the top bar's toggle, and in orbit the
// transmission readout, TorpedoCam's follow buttons, leaving, pausing and
// zooming. elm/OrbitTools.elm draws them from this reading.
import {playerTorpedoes, torpedoCamActive} from './torpedo-cam.ts';
import {transmissionNotice} from './sonar-transmitters.ts';
import {operatingFraction} from './equipment.ts';

// What the reading needs of the patrol.
export interface OrbitWorld {
  difficulty: {orbitCamera: boolean; torpedoCam: boolean};
  projectiles: Parameters<typeof playerTorpedoes>[0];
  imagers: Parameters<typeof transmissionNotice>[0];
  systems: {sonar: number};
}

export interface FollowButton {digit: number; label: string; pressed: boolean}
export interface OrbitToolsReading {
  available: boolean; openTitle: string; shown: boolean; paused: boolean; transmission: string; followShown: boolean; follows: FollowButton[];
}

// The sub (0), then the player's torpedoes in the water in launch order (1 to 9); the one
// followed is pressed.
export function followButtons(shots: readonly {id: number}[], follow: number | null): FollowButton[] {
  return [{digit: 0, label: 'SUB', pressed: follow === null}, ...shots.slice(0, 9).map((p, i) => ({digit: i + 1, label: 'T' + (i + 1), pressed: follow === p.id}))];
}

// The toggle is offered when the difficulty allows the orbit camera and the 3D scene runs;
// the follow buttons show in orbit with TorpedoCam on, while a torpedo runs or one is followed.
export function orbitToolsReading(s: OrbitWorld, view: string, paused: boolean, follow: number | null, scene: boolean, toggleKey: string): OrbitToolsReading {
  const shots = view === 'orbit' && torpedoCamActive(s.difficulty) ? playerTorpedoes(s.projectiles) : [];
  return {available: s.difficulty.orbitCamera && scene, openTitle: 'Toggle external camera [' + toggleKey + ']', shown: view === 'orbit', paused,
    transmission: transmissionNotice(s.imagers, operatingFraction(s.systems.sonar) > 0), followShown: shots.length > 0 || follow !== null, follows: followButtons(shots, follow)};
}
