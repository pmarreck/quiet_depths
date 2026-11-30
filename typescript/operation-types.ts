// Rescue and survey records retained after their simulation moved to Elm.
type Point = {x: number; y: number};
export interface Site extends Point {hull: number; depth: number; heading: number; kind: string; name: string; speed: number}
export interface Operation {
  rescued: number; remaining: number; dead: number; known: boolean; assessment: number; boarding: number; diverReturn: number; holding: boolean;
  active: boolean; scan: number; photoAngles: number[]; lastCasualty: number; completed: boolean; find: string | null;
}
