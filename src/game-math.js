import {nativeMathProvider} from './math-provider.js';

// The site packager binds these exports to the pinned Wasm package.
export const gameMath = globalThis.Math;
export const defaultMathProvider = nativeMathProvider;
