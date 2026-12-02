import {test} from 'node:test';
import assert from 'node:assert/strict';
import {call} from './elm-sim.mjs';

function responses(scene, requests) {
  const results = call('stationNav.sequence', scene, requests.map(({available, ...request}, id) => ({
    id, action: '', view: '', previous: '', surfaced: false, paused: false, ...request,
    available: {scope: true, rov: true, scene, canOrbit: true, ...available},
  })));
  assert.deepEqual(results.map(r => r.id), requests.map((_, id) => id), 'each request retains its identity');
  return results;
}

function states(scene, requests) {
  return responses(scene, requests).map(({view, previous, effect, zoom}) => [view, previous, effect, zoom]);
}

test('station changes, ROV availability, and a damaged scope preserve their zoom behavior', () => {
  assert.deepEqual(states(true, [
    {action: 'begin', available: {scope: false}},
    {action: 'select', view: 'drone', available: {rov: false}},
    {action: 'select', view: 'scope'},
    {action: 'scope-lost', available: {scope: false}},
    {action: 'scope-lost', available: {scope: false}},
    {action: 'select', view: 'chart'},
  ]), [
    ['tower', 'scope', 'switch', 'scope'],
    ['tower', 'scope', 'stay', null],
    ['scope', 'scope', 'switch', 'scope'],
    ['tower', 'scope', 'fallback', null],
    ['tower', 'scope', 'stay', null],
    ['chart', 'scope', 'switch', 'chart'],
  ]);
});

test('ordered orbit intents remember their own return station and keep an exit available', () => {
  assert.deepEqual(states(true, [
    {action: 'begin', surfaced: true},
    {action: 'orbit', available: {canOrbit: false}},
    {action: 'select', view: 'sonar'},
    {action: 'orbit'},
    {action: 'orbit', available: {canOrbit: false}},
    {action: 'select', view: 'scope'},
    {action: 'orbit'},
    {action: 'orbit', available: {scope: false}},
  ]), [
    ['tower', 'scope', 'switch', 'tower'],
    ['tower', 'scope', 'stay', null],
    ['sonar', 'scope', 'switch', 'sonar'],
    ['orbit', 'sonar', 'enter-orbit', 'orbit'],
    ['sonar', 'sonar', 'leave-orbit', 'sonar'],
    ['scope', 'sonar', 'switch', 'scope'],
    ['orbit', 'scope', 'enter-orbit', 'orbit'],
    ['tower', 'scope', 'leave-orbit', 'scope'],
  ]);
});

test('saved camera views fall back without WebGL and preserve the saved orbit return station', () => {
  assert.deepEqual(states(false, [
    {action: 'begin', surfaced: true},
    {action: 'restore', view: 'orbit', previous: 'photos'},
    {action: 'restore', view: 'chart', previous: 'gun'},
    {action: 'orbit'},
  ]), [
    ['sonar', 'scope', 'switch', 'sonar'],
    ['sonar', 'photos', 'switch', 'sonar'],
    ['chart', 'gun', 'switch', 'chart'],
    ['chart', 'gun', 'stay', null],
  ]);
  assert.deepEqual(states(true, [
    {action: 'restore', view: 'orbit', previous: 'drone'},
    {action: 'orbit', available: {rov: false}},
    {action: 'orbit'},
  ]), [
    ['orbit', 'drone', 'switch', 'orbit'],
    ['orbit', 'drone', 'leave-orbit', null],
    ['drone', 'drone', 'leave-orbit', 'drone'],
  ]);
});

test('pause intents apply in order and carry through station changes and orbit', () => {
  const moves = responses(true, [
    {action: 'toggle-pause'},
    {action: 'toggle-pause'},
    {action: 'pause', paused: true},
    {action: 'pause', paused: true},
    {action: 'select', view: 'chart'},
    {action: 'orbit'},
    {action: 'pause', paused: false},
    {action: 'orbit'},
  ]);
  assert.deepEqual(moves.map(r => [r.view, r.paused, r.effect]), [
    ['scope', true, 'pause'], ['scope', false, 'pause'],
    ['scope', true, 'pause'], ['scope', true, 'pause'],
    ['chart', true, 'switch'], ['orbit', true, 'enter-orbit'],
    ['orbit', false, 'pause'], ['chart', false, 'leave-orbit'],
  ]);
});
