const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const path = require('path');
const { StationApiClient } = require('../utils/station-api');
const { uiLogin } = require('../utils/ui-login');

/**
 * Station pause / resume E2E.
 *
 * Covers three paths that share the station cache status:
 *   1. PAUSE via the station toolbar: the station view served from the cache
 *      mirrors PAUSED and the toolbar swaps stopTask for startTask.
 *   2. RESUME via the toolbar: the view returns to ONLINE and the buttons swap
 *      back.
 *   3. Recovery after cache loss: a PAUSED station whose station cache (and
 *      WES work-station cache) disappeared - e.g. a station-server restart or a
 *      Redis flush - must be recoverable with a plain ONLINE request. WES only
 *      allows OFFLINE -> ONLINE, so OnlineHandler must resume the PAUSED
 *      station instead of failing.
 *
 * Prerequisites: seed-server-baseline.js + seed-env.js. The recovery step
 * deletes Redis keys through scripts/redis-del.js, so REDIS_HOST/REDIS_PORT
 * (and REDIS_DB) must point at the stack's Redis like the seed scripts.
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ONLINE_EVENT = JSON.stringify({ workStationMode: 'PICKING', hasOrder: true });
const STATION_CACHE_KEY = 'WorkStation:1';
const WES_STATION_CACHE_KEY = '_wms:basic:work:station:cache::1';

function clearRedisKeys(keys) {
  execFileSync(
    'node',
    [path.join(__dirname, '..', 'scripts', 'redis-del.js'), ...keys],
    { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
}

async function waitForStatus(station, expected, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      const view = await station.getView();
      last = view?.workStationStatus;
      if (last === expected) return view;
    } catch (e) {
      last = e.message;
    }
    await sleep(500);
  }
  throw new Error(
    `station status did not become ${expected} within ${timeoutMs}ms (last: ${last})`
  );
}

test.describe('Station — Pause / Resume', () => {
  test('pause and resume sync the view + toolbar, and ONLINE recovers a paused cache-less station', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);

    await page.addInitScript(() => localStorage.setItem('i18nextLng', 'zh-CN'));
    await uiLogin(page);

    const wsToken = await page.evaluate(() => localStorage.getItem('ws_token'));
    const station = new StationApiClient(request);
    station.setToken(wsToken);
    await page.evaluate(() => localStorage.setItem('stationId', '1'));

    const stopButton = page.locator('[data-testid="stopTask"]');
    const startButton = page.locator('[data-testid="startTask"]');

    try {
      await station.clearSearchCache();
      await station.online('PICKING', true);
      const view = await station.getView();
      expect(view.workStationStatus, 'station should start ONLINE').toBe('ONLINE');

      // ----- Open the outbound station page -----
      await page.evaluate(() => document.querySelector('a[href="/wms/workStation"]')?.click());
      await page.waitForURL((u) => u.pathname === '/wms/workStation/outbound', {
        timeout: 25_000,
      });

      await expect(stopButton).toBeVisible({ timeout: 15_000 });
      await expect(startButton).toHaveCount(0);

      // ----- Step 1: PAUSE from the toolbar -----
      await stopButton.click();
      await waitForStatus(station, 'PAUSED');
      await expect(startButton).toBeVisible({ timeout: 15_000 });
      await expect(stopButton).toHaveCount(0);
      console.log('[pause] toolbar pause mirrored to the station view');

      // ----- Step 2: RESUME from the toolbar -----
      await startButton.click();
      await waitForStatus(station, 'ONLINE');
      await expect(stopButton).toBeVisible({ timeout: 15_000 });
      await expect(startButton).toHaveCount(0);
      console.log('[resume] toolbar resume mirrored to the station view');

      // ----- Step 3: recovery after the station cache is lost while PAUSED -----
      await station.action('PAUSE', '');
      await waitForStatus(station, 'PAUSED');

      clearRedisKeys([STATION_CACHE_KEY, WES_STATION_CACHE_KEY]);
      await expect
        .poll(
          async () => {
            try {
              await station.getView();
              return 'present';
            } catch (e) {
              return 'missing';
            }
          },
          { timeout: 10_000 }
        )
        .toBe('missing');

      // Send ONLINE directly (not station.online(), whose RESUME fallback would
      // mask a missing PAUSED path in OnlineHandler).
      await station.action('ONLINE', ONLINE_EVENT);
      const recovered = await station.getView();
      expect(recovered.workStationStatus, 'recovered station should be ONLINE').toBe(
        'ONLINE'
      );
      expect(recovered.workStationMode, 'recovered station should keep PICKING').toBe(
        'PICKING'
      );
      expect(
        recovered.putWallArea,
        'ONLINE on a paused station must rebuild the station cache'
      ).toBeTruthy();
      expect(recovered.workLocationArea).toBeTruthy();
      console.log('[recover] ONLINE rebuilt the cache of the paused station');
    } finally {
      // Best-effort restore so later scenarios start with an online station.
      await station.action('RESUME', '').catch(() => {});
      try {
        await station.getView();
      } catch (e) {
        await station.action('ONLINE', ONLINE_EVENT).catch(() => {});
      }
    }
  });
});
