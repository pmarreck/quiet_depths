import assert from 'node:assert/strict';
import {openPage} from './cdp.mjs';

const [cdp, site] = process.argv.slice(2);
const app = new URL('quiet_depths/', site);
// The approved submarine artwork. Updating its design should update these digests.
const artwork = {
  180: '1f8658259eb2275e375641ad65dd6c5525eb76f24fa53e29bcd54874b2f59173',
  192: '2f752000d1b0edf9b3b2c88f46eda01788ad8c88c9edbad16a76e982565b7807',
  512: '29b70637bb8132218d9962c733c2b4249d039a30f83cce8f108fbefa839262f4',
};

async function readInstallAssets(scope) {
  const require = (ok, message) => { if (!ok) throw new Error(message); };
  const link = rel => {
    const links = [...document.head.querySelectorAll(`link[rel~="${rel}"]`)];
    require(links.length === 1 && links[0].href, 'Expected one ' + rel + ' link in the page head');
    return links[0];
  };
  const get = async (url, type) => {
    require(url.startsWith(scope), 'Install asset escaped the Pages subdirectory: ' + url);
    const response = await fetch(url, {redirect: 'error', cache: 'no-store'})
      .catch(error => { throw new Error('Could not fetch install asset ' + url, {cause: error}); });
    require(response.status === 200, url + ' returned HTTP ' + response.status);
    require(response.headers.get('Content-Type')?.split(';')[0] === type, url + ' is not served as ' + type);
    return response;
  };
  const icon = async (url, sizes) => {
    const response = await get(url, 'image/png');
    const blob = await response.blob();
    const image = await createImageBitmap(blob);
    const dimensions = `${image.width}x${image.height}`;
    image.close();
    require(dimensions === sizes, url + ' decoded as ' + dimensions + ' and declared ' + sizes);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
    return {url, dimensions, digest: Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')};
  };
  const manifestUrl = link('manifest').href;
  const manifest = await (await get(manifestUrl, 'application/manifest+json')).json();
  const installUrl = path => new URL(path, manifestUrl).href;
  require(manifest.name === 'Quiet Depths' && manifest.display === 'standalone', 'Expected the standalone Quiet Depths app');
  for (const key of ['id', 'start_url', 'scope'])
    require(installUrl(manifest[key]) === scope, 'Wrong app manifest ' + key);
  const touch = link('apple-touch-icon');
  const favicon = link('icon');
  return {
    manifestUrl,
    touch: await icon(touch.href, touch.sizes.value),
    favicon: await icon(favicon.href, favicon.sizes.value),
    manifest: await Promise.all(manifest.icons.map(entry => {
      require(entry.type === 'image/png', entry.src + ' must declare its PNG type');
      require((entry.purpose ?? 'any').split(/\s+/).includes('any'), entry.src + ' must be offered as a general-purpose icon');
      return icon(installUrl(entry.src), entry.sizes);
    })),
  };
}

const page = await openPage(cdp);
const read = () => page.evaluate(`(${readInstallAssets})(${JSON.stringify(app.href)})`);
try {
  await page.clear(app.href);
  await page.send('Network.enable');
  await page.send('Network.setBypassServiceWorker', {bypass: true});
  await page.load(app.href);
  const online = await read();
  const parsed = await page.send('Page.getAppManifest');
  assert.equal(parsed.url, online.manifestUrl, 'Chromium found the linked manifest');
  assert.deepEqual(parsed.errors.filter(error => error.critical), [], 'Chromium parsed the web app manifest');
  assert.deepEqual([online.touch.dimensions, online.touch.digest], ['180x180', artwork[180]]);
  assert.deepEqual([online.favicon.dimensions, online.favicon.digest], ['192x192', artwork[192]]);
  assert.deepEqual(
    online.manifest.map(({dimensions, digest}) => [dimensions, digest]).sort(),
    [['192x192', artwork[192]], ['512x512', artwork[512]]],
  );

  await page.send('Network.setBlockedURLs', {urls: [online.touch.url]});
  await assert.rejects(read, error => error.message.includes('Could not fetch install asset ' + online.touch.url));
  await page.send('Network.setBlockedURLs', {urls: []});
  await page.send('Network.setBypassServiceWorker', {bypass: false});
  await page.until(`navigator.serviceWorker.controller?.scriptURL === ${JSON.stringify(new URL('service-worker.js', app).href)}`, 60000);
  await page.send('Network.emulateNetworkConditions', {offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0});
  await page.load(new URL('index.html?install-check', app).href);
  assert.deepEqual(await read(), online, 'The installed app serves the same icons offline');
  console.log('The Pages-scoped install assets decode online and offline, and blocking the touch icon fails the check.');
} finally {
  await page.close();
}
