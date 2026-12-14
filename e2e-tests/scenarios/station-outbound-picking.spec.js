const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const path = require('path');
const { StationApiClient } = require('../utils/station-api');
const { uiLogin } = require('../utils/ui-login');

/**
 * Station outbound picking E2E.
 *
 * Prerequisites (seeded by scripts/seed-env.js): warehouse WH001, SKU001 with
 * container stock CTN001, put-wall PW01 bound to workstation ST001, the
 * picking-station config that displays tobeOperatedQty, and the WES outbound
 * pipeline that dispatches picking orders to put-wall slots.
 *
 * The test drives the REAL station UI: binds a transfer container to a slot via
 * the put-wall scan input, simulates the robot delivering the source container
 * via the station API (CONTAINER_ARRIVED), scans the SKU in the SKU area, then
 * taps the slot to complete the pick and again to seal the container.
 *
 * Besides "the operation went through", every stage asserts what the operator
 * can actually see: the standby copy, the bound tote code, and the dispatch
 * quantity / background color configured for the station.
 */

// Slot background colors rendered by client/src/pages/wms/station/widgets/PutWall/types.ts.
const SLOT_COLORS = { RED: '#f87171', BLUE: '#60a5fa', GREEN: '#34d399', GRAY: '#d1d5db' };

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  const expanded = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  const int = parseInt(expanded, 16);
  return `rgb(${(int >> 16) & 255}, ${(int >> 8) & 255}, ${int & 255})`;
}

function findPutWallSlot(view, slotCode) {
  return (view?.putWallArea?.putWallViews || [])
    .flatMap((wall) => wall.putWallSlots || [])
    .find((slot) => slot.putWallSlotCode === slotCode);
}

function enabledPutWallSlots(view) {
  return (view?.putWallArea?.putWallViews || [])
    .flatMap((wall) => wall.putWallSlots || [])
    .filter((slot) => slot.enable !== false);
}

/**
 * The step rail and instruction are rendered from the workflow state, not from
 * the server's focus selection. These selectors work against the real UI:
 * `.picking-step--active` marks the current step and
 * `.picking-instruction__text` is the operator instruction line.
 */
function activeStep(page) {
  return page.locator('.picking-step--active');
}

function instruction(page) {
  return page.locator('.picking-instruction__text');
}

function findArrivedContainer(view, containerCode) {
  return (view?.workLocationArea?.workLocationViews || [])
    .flatMap((v) => v.workLocationSlots || [])
    .map((slot) => slot.arrivedContainer)
    .find((container) => container?.containerCode === containerCode);
}

function processingTasksForSlot(view, slotCode) {
  return (view?.skuArea?.operationViews || [])
    .flatMap((v) => v.operationTaskDTOs || [])
    .filter((t) => t.targetLocationCode === slotCode && t.taskStatus === 'PROCESSING');
}

/** Poll the station view until the slot satisfies the predicate. */
async function waitForPutWallSlot(station, slotCode, predicate, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  let slot;
  while (Date.now() < deadline) {
    const view = await station.getView();
    slot = findPutWallSlot(view, slotCode);
    if (slot && predicate(slot)) return { slot, view };
    await new Promise((r) => setTimeout(r, 500));
  }
  return { slot, view: await station.getView() };
}

test.describe('Station — Outbound Picking Flow', () => {
  test('outbound picking at workstation: bind → deliver → scan SKU → pick → seal', async ({ page, request }) => {
    // A cold pipeline can take ~2 minutes to dispatch an order to a slot
    // (wave scheduler cycle + put-wall assignment), then ~40s for the UI flow.
    test.setTimeout(300_000);

    // ----- Step 0: Log in through the real login page -----
    // Pin the UI language so text assertions are deterministic (the fallback is
    // zh-CN, but a browser profile with another language would flip it).
    await page.addInitScript(() => localStorage.setItem('i18nextLng', 'zh-CN'));
    await uiLogin(page);

    // Reuse the browser session token for all API calls. A second signin would
    // overwrite the per-user token in Redis and invalidate the browser session.
    const wsToken = await page.evaluate(() => localStorage.getItem('ws_token'));
    const station = new StationApiClient(request);
    station.setToken(wsToken);

    // Pin this browser session to workstation ST001.
    await page.evaluate(() => localStorage.setItem('stationId', '1'));

    // ----- Step 1: Setup via station API -----
    // Clear the bean-searcher class cache (a bad showColumns run poisons an
    // identity until cleared), then bring the station online (re-initializes the
    // Redis cache from DB) and make sure at least one slot is WAITING_BINDING.
    await station.clearSearchCache();
    await station.online();

    // The station view is the API surface the UI renders. If the config that
    // feeds it is not copied into the cache, the wall silently renders blank.
    const viewAfterOnline = await station.getView();
    expect(viewAfterOnline.workStationStatus, 'station should be ONLINE').toBe('ONLINE');
    expect(viewAfterOnline.workStationMode, 'station should be PICKING').toBe('PICKING');
    expect(
      viewAfterOnline.putWallArea?.putWallTagConfigDTO?.waitingBinding?.color,
      'waitingBinding tag color must reach the view (WorkStationCache.online copies it)'
    ).toBeTruthy();
    expect(
      (viewAfterOnline.workLocationArea?.workLocationViews || []).length,
      'work location views must reach the view'
    ).toBeGreaterThan(0);

    const slotCode = await station.ensureWaitingBindingSlot();
    console.log(`[setup] picking slot: ${slotCode}`);
    const transferContainer = `TOTE_${Date.now()}`;
    const skuCode = 'SKU001';

    // ----- Step 2: Navigate to the station outbound page -----
    // page.goto deep links get redirected to /wms/dashboard by TabsLayout, so we
    // click the 工作站 sidebar menu; the WorkStationCard auto-navigates to
    // /wms/workStation/outbound because the station is ONLINE + PICKING.
    await page.evaluate(() => document.querySelector('a[href="/wms/workStation"]')?.click());
    await page.waitForURL((u) => u.pathname === '/wms/workStation/outbound', { timeout: 25_000 });
    await page.waitForSelector('input[data-testid="scanSkuCode"]', { timeout: 20_000 });

    // The robot has not delivered a source container yet, so the container
    // area must render its standby copy instead of a blank card.
    const emptyContainerArea = page.getByTestId('containerAreaEmpty');
    await expect(emptyContainerArea).toBeVisible({ timeout: 15_000 });
    await expect(emptyContainerArea).toContainText('等待容器到达');

    // The slot is WAITING_BINDING, so the workflow is in the bind stage — the
    // instruction must ask to bind a container rather than wait for one or sow.
    await expect(page.locator('[data-testid="waitingBinding"]').filter({ hasText: slotCode })).toBeVisible({ timeout: 15_000 });
    await expect(activeStep(page)).toHaveText('绑定容器');
    await expect(instruction(page)).toContainText(slotCode);
    await expect(instruction(page)).toContainText('绑定');

    // ----- Step 3: Bind a transfer container to the slot -----
    // The put-wall has an invisible scan input; scanning the slot code selects
    // the slot, then scanning the container code binds it.
    const scanInput = page.locator('input[class*="opacity-0"], input.absolute.inset-0').first();
    await expect(scanInput).toBeVisible({ timeout: 15_000 });
    await scanInput.fill(slotCode);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    await scanInput.fill(transferContainer);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    console.log(`[bind] slot ${slotCode} <- ${transferContainer}`);

    // Verify the slot is BOUND and carries the transfer container via API...
    const viewAfterBind = await station.getView();
    const boundSlot = findPutWallSlot(viewAfterBind, slotCode);
    expect(boundSlot, `slot ${slotCode} should be BOUND`).not.toBeUndefined();
    expect(boundSlot.putWallSlotStatus).toBe('BOUND');
    expect(boundSlot.transferContainerCode).toBe(transferContainer);

    // ...and that the operator can see the tote code on the slot itself.
    const boundSlotCell = page.locator('[data-testid="bound"]').filter({ hasText: slotCode });
    await expect(boundSlotCell).toContainText(transferContainer, { timeout: 15_000 });

    // Binding is done: the rail must move on to product confirmation. No slot
    // is DISPATCH and no task is PROCESSING, so the wall must not claim sowing.
    await expect(activeStep(page)).toHaveText('商品确认');
    await expect(instruction(page)).toContainText('等待容器到达');
    expect(
      enabledPutWallSlots(viewAfterBind).filter((s) => s.putWallSlotStatus === 'DISPATCH'),
      'no slot may be DISPATCH before scanning the SKU'
    ).toHaveLength(0);

    // Reproduce the reported mismatch: clicking/focusing the put-wall panel sets
    // the server focus (chooseArea) to PUT_WALL_AREA even though the wall has no
    // DISPATCH slot. The step rail and instruction must stay driven by the wall
    // state instead of claiming "complete the dispatch".
    await page.locator('.picking-wall__label').click();
    await expect
      .poll(async () => (await station.getView()).chooseArea, { timeout: 10_000 })
      .toBe('PUT_WALL_AREA');
    await expect(activeStep(page)).toHaveText('商品确认');
    await expect(instruction(page)).not.toContainText('分播');
    await expect(boundSlotCell).toBeVisible();

    // ----- Step 4: Robot delivers the source container (simulated) -----
    // The allocator may pick any container holding the SKU (another scenario,
    // e.g. inbound receiving, can add stock), so resolve the container from the
    // picking task instead of assuming CTN001.
    const sourceContainer = execFileSync(
      'node',
      [path.join(__dirname, '..', 'scripts', 'get-pick-source.js'), slotCode],
      { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }
    ).trim();
    console.log(`[setup] source container: ${sourceContainer}`);
    await station.containerArrived(sourceContainer);
    await page.waitForTimeout(2000);

    // API: the arrived container must be placed in the work location area with
    // its layout resolved (the shelf renders containerSlotSpecs).
    const viewAfterArrival = await station.getView();
    const arrivedContainer = findArrivedContainer(viewAfterArrival, sourceContainer);
    expect(arrivedContainer, `container ${sourceContainer} should be in workLocationArea`).toBeTruthy();
    expect(arrivedContainer.containerCode).toBe(sourceContainer);
    expect(arrivedContainer.containerSpec, 'containerSpec must be resolved for the shelf').toBeTruthy();
    expect(arrivedContainer.containerSpec.containerSlotSpecs.length).toBeGreaterThan(0);

    // UI: the arrived container must replace the standby and be visible in the
    // container area (the shelf header renders the container code).
    await expect(page.getByTestId('containerAreaEmpty')).toHaveCount(0);
    await expect(page.getByTestId('arrivedContainerCode')).toHaveText(sourceContainer, { timeout: 15_000 });

    // The arrived container carries pending tasks, so the active step is still
    // product confirmation and the instruction asks to scan the product.
    await expect(activeStep(page)).toHaveText('商品确认');
    await expect(instruction(page)).toContainText('扫描商品条码');

    // ----- Step 5: Scan the SKU in the SKU area -----
    const skuInput = page.locator('input[data-testid="scanSkuCode"]');
    await skuInput.fill(skuCode);
    await page.keyboard.press('Enter');
    // The SKU area should now show the SKU being picked.
    await expect(page.locator('text=' + skuCode)).toBeVisible({ timeout: 10_000 });
    console.log('[pick] scanned SKU', skuCode);

    // ----- Step 6: Verify what the operator sees before confirming the pick -----
    const { slot: dispatchSlotData, view: viewAfterScan } = await waitForPutWallSlot(
      station,
      slotCode,
      (slot) => slot.putWallSlotStatus === 'DISPATCH'
    );
    expect(dispatchSlotData?.putWallSlotStatus, `slot ${slotCode} should be DISPATCH after scanning`).toBe('DISPATCH');

    // Expected quantities are derived from the tasks the server is processing,
    // not hardcoded, so the assertions survive order/SKU changes.
    const tasksForSlot = processingTasksForSlot(viewAfterScan, slotCode);
    expect(tasksForSlot.length, 'scanning must leave PROCESSING tasks for the slot').toBeGreaterThan(0);
    const expectedRequiredQty = tasksForSlot.reduce((sum, t) => sum + t.requiredQty, 0);
    const expectedTobeOperatedQty = tasksForSlot.reduce(
      (sum, t) => sum + (t.requiredQty - (t.operatedQty || 0) - (t.abnormalQty || 0)),
      0
    );
    expect(dispatchSlotData.qtyDispatched).toBe(expectedRequiredQty);

    const qtyField = (dispatchSlotData.putWallSlotDesc || []).find((f) => f.fieldName === 'tobeOperatedQty');
    expect(qtyField, 'putWallSlotDesc must include tobeOperatedQty (see seed-env.js)').toBeTruthy();
    expect(String(qtyField.fieldValue)).toBe(String(expectedTobeOperatedQty));

    // The arriving source container's active cell must be highlighted.
    const sourceContainerSlot = tasksForSlot[0].sourceContainerSlot;
    expect(sourceContainerSlot, 'picking task must carry sourceContainerSlot').toBeTruthy();
    const arrivedSlotView = (viewAfterScan.workLocationArea?.workLocationViews || [])
      .flatMap((v) => v.workLocationSlots || [])
      .find((s) => s.arrivedContainer?.containerCode === sourceContainer);
    expect(arrivedSlotView, 'arrived container slot must stay in the view').toBeTruthy();
    expect(arrivedSlotView.activeSlotCodes || []).toContain(sourceContainerSlot);

    // UI: the dispatch slot shows the configured quantity and the configured
    // status color (read from the view, so a config change is not a test break).
    const dispatchSlotCell = page.locator('[data-testid="dispatch"]').filter({ hasText: slotCode });
    await expect(dispatchSlotCell).toBeVisible({ timeout: 15_000 });
    await expect(dispatchSlotCell).toContainText(String(expectedTobeOperatedQty));
    const dispatchColor = viewAfterScan.putWallArea.putWallTagConfigDTO.dispatch.color;
    await expect(dispatchSlotCell).toHaveCSS(
      'background-color',
      hexToRgb(SLOT_COLORS[dispatchColor] || '#ffffff')
    );

    // The rail and instruction must match the DISPATCH slot on the wall.
    await expect(activeStep(page)).toHaveText('播种');
    await expect(instruction(page)).toContainText(slotCode);
    await expect(instruction(page)).toContainText('放入');

    // ----- Step 7: Tap the slot to confirm the pick -----
    // After scanning, the bound slot becomes DISPATCH (待分拨); tapping it
    // completes the pick and the slot moves to WAITING_SEAL (待封箱).
    await dispatchSlotCell.click();
    await page.waitForTimeout(1500);

    // ----- Step 8: Tap the slot again to seal the container -----
    const sealSlotCell = page.locator('[data-testid="waitingSeal"]').filter({ hasText: slotCode });
    await expect(sealSlotCell).toBeVisible({ timeout: 15_000 });

    // The wall slot is now WAITING_SEAL, so the instruction must ask to seal
    // instead of asking to scan a product or dispatch.
    await expect(instruction(page)).toContainText('封箱');
    await expect(instruction(page)).toContainText(slotCode);

    await sealSlotCell.click();
    await page.waitForTimeout(2000);

    // ----- Step 9: Verify via API -----
    const { slot } = await waitForPutWallSlot(station, slotCode, (s) => s.putWallSlotStatus === 'IDLE');
    expect(slot, `slot ${slotCode} should be IDLE after seal`).not.toBeUndefined();
    expect(slot.putWallSlotStatus).toBe('IDLE');
    // The ordered task fields are only valid while the slot is DISPATCH.
    expect(slot.putWallSlotDesc || []).toHaveLength(0);
    expect(slot.qtyDispatched ?? null).toBeNull();

    // The picking order behind the slot should be PICKED.
    const searchResp = await station.search('WPickingOrder', { id: String(boundSlot.pickingOrderId) }, [
      { name: 'id' },
      { name: 'pickingOrderNo' },
      { name: 'pickingOrderStatus' },
    ]);
    const pickingData = await searchResp.json();
    const pickingOrder = (pickingData.items || []).find((o) => String(o.id) === String(boundSlot.pickingOrderId));
    expect(pickingOrder, 'picking order should be PICKED').not.toBeUndefined();
    expect(pickingOrder.pickingOrderStatus).toBe('PICKED');
    const finalView = await station.getView();
    console.log('[verify] slots:', (finalView.putWallArea.putWallViews[0].putWallSlots || []).map((s) => `${s.putWallSlotCode}:${s.putWallSlotStatus}`).join(' '));

    // No slot is DISPATCH and no task remains: the rail must return to idle
    // instead of staying on the sowing step.
    expect(
      enabledPutWallSlots(finalView).filter((s) => s.putWallSlotStatus === 'DISPATCH' || s.putWallSlotStatus === 'WAITING_SEAL'),
      'all slots should be free after sealing'
    ).toHaveLength(0);
    expect(
      (finalView.skuArea?.operationViews || []).flatMap((v) => v.operationTaskDTOs || []),
      'no picking tasks may remain after sealing'
    ).toHaveLength(0);
    expect(
      finalView.chooseArea ?? null,
      'station focus must clear when no work remains'
    ).toBeNull();
    await expect(activeStep(page)).toHaveCount(0);
    await expect(instruction(page)).not.toContainText('分播');
    await expect(instruction(page)).not.toContainText('封箱');
  });
});
