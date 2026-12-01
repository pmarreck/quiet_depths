// Mirrored in elm/Sim/Suspicion.elm until the simulation moves to Elm: change both; tests/sim-*.test.mjs hold them equal.

type Point={x:number;y:number};
type Clue=Point & {time:number};
export type SuspicionWatch=Point & {alert:number;heading:number;id:string;kind:string;depth?:number;clue?:Clue;nextInquiry?:number};
export type SuspicionPatrol=Point & {time:number;heading:number;depth:number;patrol:{seed:number};difficulty:{pingDetection:number;detection:number;pursuit:number}};

export function suspicionLabel(level:number,ships:readonly {tracking?:string|null}[]) {
  if(level>=60&&ships.some(v=>v.tracking==='tracking'))return 'Under pursuit';
  if(level>=30)return 'Searching';
  if(level>=12)return 'Suspicious';
  return 'No suspicion';
}
