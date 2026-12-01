// Signal records shared by the page and worker; signal rules live in Elm.
type Point = {x: number; y: number};
export interface Estimate extends Point {text: string; time: number; radius: number; sender: string; number: number}
export interface Transmission {estimate: Estimate; elapsed: number; since: number | null; copied: number; delivered: boolean; completedAt: number | null}
export type LampFix = Estimate & {target: string; depth: number; course: number; speed: number};
