// Watch warning rules live in Elm; the page supplies call text and the saved shape.
export type BatteryWarning = 0 | 1 | 2;
export interface WatchWarnings {bottom:boolean;battery:BatteryWarning}
export const bottomCall='Depth warning · Less than 20 m below the keel.';
export const batteryCall=(level:1|2)=>level===2?'Critical battery · Reserve at or below 10%.':'Low battery · Less than 20% charge.';
