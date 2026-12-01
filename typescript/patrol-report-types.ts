// The vessel and listener slices formerly inferred from hearWreck.
export interface ReportVessel {id: string; name: string; military?: boolean; side?: string; playerDamaged?: boolean; neutralHitAt?: number; wreckMark?: {x: number; y: number; observed: boolean}}
export interface WreckListener {x: number; y: number; ships: ReportVessel[]}
