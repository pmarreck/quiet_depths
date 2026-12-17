import {test} from 'node:test';
import {verifyWorldSaves} from './world-saves.mjs';

test('Elm world records round-trip every long patrol save apart from page fields', () => verifyWorldSaves(true));
