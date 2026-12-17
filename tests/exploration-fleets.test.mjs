import {test} from 'node:test';
import {checkExtendedPatrol} from './extended-patrol.mjs';

test('both fleets get three real minutes at 20x, surviving pause, save, and an extended patrol clock', () => checkExtendedPatrol('tiebreaker'));
