import {pageSource} from './page-source.mjs';
import {call, createGame, refreshReadings} from './elm-sim.mjs';
// Elm words the recon panel and the photographs.
// scripts/browser-recon-check.mjs works them in a real browser.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {photoInput} from '../src/photos.js';
import {reconStatus} from '../src/worker-readings.js';

const reconPanelReading = (world, placing, areaChosen, requestEnabled) =>
  call('reconPanel.describe', {satellite: !!world.difficulty.satellite, placing, areaChosen, requestEnabled, status: reconStatus(world)});
const photoMetadata = photo => call('photoDetails.text', photoInput(photo).meta);
const photoCards = archive => call('photoGallery.cards', archive.map(photoInput));

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [page, app, gallery, dialog, flake] = await Promise.all(['src/index.html', 'src/app.js', 'elm/PhotoGallery.elm', 'elm/PhotoDialog.elm', 'flake.nix'].map(path=>path==="src/app.js"?pageSource():read(path)));

test('the recon panel says what the task needs next, and its stage and progress', () => {
  const s = createGame('recon', 1972);
  assert.deepEqual(reconPanelReading(s, false, false, false), {shown: true, title: 'ORBITAL RECONNAISSANCE', detail: 'Place a 10 km square on the chart. Select a search square first.',
    link: 'Slow shallow VLF relay', progress: 0, phase: 'idle', loading: false, requestEnabled: false});
  assert.equal(reconPanelReading(s, true, false, false).detail, 'Place a 10 km square on the chart. Tap the chart to place the square.');
  assert.deepEqual([reconPanelReading(s, false, true, true).detail, reconPanelReading(s, false, true, true).requestEnabled], ['Place a 10 km square on the chart.', true]);
  const waiting = {...s, recon: {...s.recon, cooldownUntil: s.time + 41.2}};
  refreshReadings(waiting);
  assert.equal(reconPanelReading(waiting, false, true, false).detail, 'Place a 10 km square on the chart. Next task in 42 s.');
  const unsupported = {...s, difficulty: {...s.difficulty, satellite: false}};
  refreshReadings(unsupported);
  assert.equal(reconPanelReading(unsupported, false, false, false).shown, false);
});

test('a photograph\'s details name its camera, its times and where it looked, or its coverage', () => {
  assert.equal(photoMetadata({source: 'scope', takenAt: 125.7, image: '', bearing: 40.4, depth: 12.2}), 'PERISCOPE · CAPTURE 2m 5s · 040° · 12 m');
  assert.equal(photoMetadata({source: 'drone', takenAt: 3, image: ''}), 'ROV CAMERA · CAPTURE 0m 3s · 000° · 0 m');
  assert.equal(photoMetadata({source: 'satellite', takenAt: 600, receivedAt: 662.9, image: '', coverage: .834, night: true}), 'ORBITAL RECON · CAPTURE 10m 0s · RECEIVED 11m 2s · 83% COVERAGE · LIGHTS ONLY');
  assert.equal(photoMetadata({source: 'satellite', takenAt: 600, image: ''}), 'ORBITAL RECON · CAPTURE 10m 0s · COVERAGE UNKNOWN');
});

test('the gallery shows the newest photograph first, each with its own key', () => {
  const archive = [{id: 1, source: 'scope', takenAt: 0, image: 'data:a', caption: 'First', bearing: 1, depth: 2}, {id: 'r7', source: 'drone', takenAt: 9, image: 'data:b'}];
  assert.deepEqual(photoCards(archive), [
    {id: 'r7', image: 'data:b', caption: '', details: 'ROV CAMERA · CAPTURE 0m 9s · 000° · 0 m'},
    {id: '1', image: 'data:a', caption: 'First', details: 'PERISCOPE · CAPTURE 0m 0s · 001° · 2 m'}]);
});

test('the three views stand where the page drew them, and the page no longer builds them', () => {
  assert.match(page, /<div id="recon-root"><\/div><div id="resources-root"><\/div>/);
  assert.match(page, /<div id="view-header-root"><\/div>\n\s*<div id="gallery-root"><\/div><div id="order-sheet-root"><\/div>/);
  assert.match(page, /<dialog id="photo-dialog" aria-labelledby="photo-title"><div id="photo-dialog-root"><\/div><\/dialog>/);
  assert.doesNotMatch(page, /id="(recon-panel|recon-title|recon-detail|recon-link|recon-progress|request-recon|show-recon-chart|photo-gallery|photo-empty|photo-title|photo-meta|photo-full|close-photo)"/);
  for (const view of ['ReconPanel', 'PhotoGallery', 'PhotoDialog']) assert.ok(flake.includes(`elm/${view}.elm`), view);
  assert.doesNotMatch(app, /\$\('(recon-panel|recon-title|recon-detail|recon-link|recon-progress|request-recon|show-recon-chart|photo-gallery|photo-empty|photo-title|photo-meta|photo-full|close-photo)'\)/);
  assert.match(gallery, /Html\.Keyed\.node "div"/, 'a card keeps its element as others arrive');
  assert.match(dialog, /h2 \[ id "photo-title" \] \[ text r\.title \]/, 'the caption names the dialog');
});

test('a recon request is checked as the command it was, and the gallery is sent only when it changes', () => {
  assert.ok(app.includes("if(kind==='request'&&page.view!=='orbit'&&canIssue(page.state,page.context())&&page.reconRequest.enabled())page.reconRequest.run();"));
  assert.ok(app.includes("page.reconView.ports.reconReading.send({satellite:!!s.difficulty.satellite,placing:page.reconPlacement,areaChosen:!!page.chart.reconArea,\n  requestEnabled:canIssue(s,page.context())&&page.reconRequest.enabled(),status:reconStatus(s)});"));
  assert.ok(app.includes("key=archive.map(p=>p.id).join(',')+'|'+(page.view==='photos');if(key!==page.galleryKey){page.galleryKey=key;page.galleryView.ports.galleryReading.send({shown:page.view==='photos',photos:archive.map(photoInput)});}"));
  const galleryResets = app.matchAll(/(?:^|[;\n])\s*(?:page\.)?galleryKey='';/g);
  assert.equal([...galleryResets].length, 3, 'a new patrol and each new photograph refresh the gallery');
  assert.doesNotMatch(app, /\bphotoKey\s*=/, 'the old key is gone everywhere');
  assert.ok(app.includes("requestAnimationFrame(()=>{$('photo-dialog').showModal();page.updateUI();page.sound.update();});"));
});
