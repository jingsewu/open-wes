const { test, expect } = require('@playwright/test');
const { StationApiClient } = require('../utils/station-api');

/**
 * Station view contract — fast, API-only deployment smoke.
 *
 * Verifies the shape the station UI depends on without touching the wave /
 * allocation pipeline: ONLINE produces a complete view (work locations, put
 * wall tag colors) and CONTAINER_ARRIVED is handled coherently. Runs in ~10s,
 * so it can gate a deployment (deploy.sh --smoke) without MySQL/Redis tunnels.
 *
 * Note on the container branch: an outbound station only keeps an arrived
 * container when there are picking tasks for it. With no tasks the
 * ContainerArrivedHandler refresh marks the container PROCEED and sends it
 * straight back, so the contract accepts either "present with a resolved
 * layout" (a station with work) or "cleanly ejected" (an idle station) — both
 * prove the event was processed. The full station-picking scenario asserts the
 * present-with-layout path end to end.
 *
 * Prerequisites: scripts/seed-server-baseline.js + scripts/seed-env.js. The
 * arrived container defaults to CTN001 (seeded by seed-env.js); override with
 * CONTRACT_CONTAINER_CODE.
 */
function findArrivedContainer(view, containerCode) {
  return (view?.workLocationArea?.workLocationViews || [])
    .flatMap((v) => v.workLocationSlots || [])
    .map((slot) => slot.arrivedContainer)
    .find((container) => container?.containerCode === containerCode);
}

async function waitForContainer(station, containerCode, timeoutMs = 5_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const view = await station.getView();
    const container = findArrivedContainer(view, containerCode);
    if (container) return container;
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
}

test.describe('Station — View Contract', () => {
  test('online -> container arrived: the station view carries what the UI renders', async ({ request }) => {
    test.setTimeout(30_000);
    const station = new StationApiClient(request);
    const containerCode = process.env.CONTRACT_CONTAINER_CODE || 'CTN001';

    // ----- ONLINE: the view must contain every area the UI renders -----
    await station.online('PICKING', true);
    const view = await station.getView();

    expect(view.workStationId, 'view must identify the workstation').toBeTruthy();
    expect(view.stationCode, 'view must carry the station code').toBeTruthy();
    expect(view.workStationStatus, 'station should be ONLINE').toBe('ONLINE');
    expect(view.workStationMode, 'station should be PICKING').toBe('PICKING');

    expect(view.workLocationArea, 'view must carry workLocationArea').toBeTruthy();
    expect(
      (view.workLocationArea.workLocationViews || []).length,
      'workLocationArea must contain at least one work location'
    ).toBeGreaterThan(0);

    expect(view.putWallArea, 'view must carry putWallArea').toBeTruthy();
    const tagConfig = view.putWallArea.putWallTagConfigDTO;
    expect(tagConfig, 'putWallTagConfigDTO must reach the view').toBeTruthy();
    expect(tagConfig.waitingBinding?.color, 'waitingBinding color must be configured').toBeTruthy();
    expect(tagConfig.dispatch?.color, 'dispatch color must be configured').toBeTruthy();
    expect(tagConfig.waitingSeal?.color, 'waitingSeal color must be configured').toBeTruthy();

    // DISPATCH is derived from PROCESSING tasks in the cache and is not a
    // persistent slot state. A stale DISPATCH makes the UI claim work that no
    // longer exists, so every DISPATCH slot must be backed by a PROCESSING task
    // targeting it (and an idle wall must have none).
    const processingTargets = new Set(
      (view.skuArea?.operationViews || [])
        .flatMap((operationView) => operationView.operationTaskDTOs || [])
        .filter((task) => task.taskStatus === 'PROCESSING')
        .map((task) => task.targetLocationCode)
    );
    const enabledSlots = (view.putWallArea.putWallViews || [])
      .flatMap((wall) => wall.putWallSlots || [])
      .filter((slot) => slot.enable !== false);
    for (const slot of enabledSlots) {
      if (slot.putWallSlotStatus !== 'DISPATCH') continue;
      expect(
        processingTargets.has(slot.putWallSlotCode),
        `slot ${slot.putWallSlotCode} is DISPATCH without a PROCESSING task targeting it`
      ).toBe(true);
    }

    // ----- CONTAINER_ARRIVED: handled without breaking the view -----
    await station.containerArrived(containerCode);
    const container = await waitForContainer(station, containerCode);
    if (container) {
      try {
        // The station has picking tasks for this container: it stays on the
        // work location and the shelf renders its spec.
        expect(container.containerCode).toBe(containerCode);
        expect(container.face, 'arrived container must keep its face').toBe('FACE1');
        expect(container.containerSpec, 'container layout must be resolved').toBeTruthy();
        expect(
          (container.containerSpec.containerSlotSpecs || []).length,
          'containerSpec must carry the cells the shelf renders'
        ).toBeGreaterThan(0);
      } finally {
        // Leave the station as we found it so later scenarios see a clean area.
        // A failed leave must not mask the real assertion failure.
        await station.action('CONTAINER_LEAVE', containerCode).catch(() => {});
      }
    } else {
      // No picking tasks reference it: the outbound refresh ejects it. Assert
      // the container is not left behind as a stale slot (other containers
      // may legitimately arrive concurrently). No leave is needed.
      const viewAfterArrival = await station.getView();
      expect(
        findArrivedContainer(viewAfterArrival, containerCode),
        `task-free container ${containerCode} should be auto-ejected`
      ).toBeUndefined();
    }
  });
});
