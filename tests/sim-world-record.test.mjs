import {test} from 'node:test';
import {verifyWorldSaves} from './world-saves.mjs';

test('Elm world records round-trip every standard patrol save apart from page fields', () => verifyWorldSaves(false));
