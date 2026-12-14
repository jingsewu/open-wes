const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const path = require('path');
const { StationApiClient } = require('../utils/station-api');
const { uiLogin } = require('../utils/ui-login');

/**
 * Station outbound multi-target picking E2E.
 *
 * Two outbound orders for the same SKU001 are dispatched to two different
 * put-wall slots. Both slots are bound, the source container arrives, and one
 * SKU scan marks the tasks for both slots PROCESSING. The station must fan the
 * single scan out to both destinations: the target list (`pickingTarget`), the
 * multi-slot instruction, highlighted slots (`picking-slot--target`), and each
 * slot must be picked and sealed independently.
 *
 * Prerequisites: scripts/seed-server-baseline.js + scripts/seed-env.js (CTN001
 * holds SKU001 stock and PW01 has >= 2 slots bound to workstation ST001). The
 * test resets the outbound pipeline on start and end so both orders allocate
 * from CTN001 and the wall starts IDLE.
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resetPipeline() {
  execFileSync('node', [path.join(__dirname, '..', 'scripts', 'reset-pipeline.js')], {
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function allPutWallSlots(view) {
  return (view?.putWallArea?.putWallViews || [])
    .flatMap((wall) => wall.putWallSlots || [])
    .filter((slot) => slot.enable !== false);
}

function putWallSlot(view, slotCode) {
  return allPutWallSlots(view).find((slot) => slot.putWallSlotCode === slotCode);
}

function skuTasks(view) {
  return (view?.skuArea?.operationViews || []).flatMap((v) => v.operationTaskDTOs || []);
}

function processingTasksForSlot(view, slotCode) {
  return skuTasks(view).filter(
    (t) => t.targetLocationCode === slotCode && t.taskStatus === 'PROCESSING'
  );
}

function pendingTasksForSlots(view, slotCodes) {
  const wanted = new Set(slotCodes);
  return skuTasks(view).filter(
    (t) => wanted.has(t.targetLocationCode) && t.taskStatus !== 'PROCESSING'
  );
}

async function waitForView(station, description, predicate, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let lastView;
  while (Date.now() < deadline) {
    const view = await station.getView();
    lastView = view;
    const value = predicate(view);
    if (value) return { view, value };
    await sleep(500);
  }
  const slots = allPutWallSlots(lastView)
    .map((s) => `${s.putWallSlotCode}:${s.putWallSlotStatus}`)
    .join(' ');
  throw new Error(
    `${description} not reached within ${timeoutMs}ms (slots: ${slots || 'none'}; chooseArea: ${lastView?.chooseArea})`
  );
}

/** Wait for a WAITING_BINDING slot whose code differs from excludeSlot. */
async function waitForAnotherWaitingBindingSlot(station, excludeSlot, timeoutMs = 240_000) {
  const deadline = Date.now() + timeoutMs;
  let lastSlots = [];
  while (Date.now() < deadline) {
    const view = await station.getView();
    const slots = allPutWallSlots(view).filter(
      (slot) => slot.putWallSlotStatus === 'WAITING_BINDING'
    );
    lastSlots = slots.map((s) => s.putWallSlotCode);
    const other = slots.find((slot) => slot.putWallSlotCode !== excludeSlot);
    if (other) return other.putWallSlotCode;
    await sleep(1000);
  }
  throw new Error(
    `no second WAITING_BINDING slot within ${timeoutMs}ms (found: ${lastSlots.join(', ') || 'none'})`
  );
}

test.describe('Station — Outbound Multi-Target Picking', () => {
  test.afterAll(() => {
    // Leave the shared pipeline clean for the single-slot picking scenario.
    try {
      resetPipeline();
    } catch (e) {
      console.log(`[teardown] reset-pipeline skipped: ${e.message}`);
    }
  });

  test('one SKU scan fans out to two bound put-wall slots', async ({ page, request }) => {
    // Two sequential wave/dispatch cycles can be slow on a cold pipeline.
    test.setTimeout(600_000);

    await page.addInitScript(() => localStorage.setItem('i18nextLng', 'zh-CN'));
    await uiLogin(page);

    const wsToken = await page.evaluate(() => localStorage.getItem('ws_token'));
    const station = new StationApiClient(request);
    station.setToken(wsToken);
    await page.evaluate(() => localStorage.setItem('stationId', '1'));

    resetPipeline();
    await station.clearSearchCache();
    await station.online('PICKING', true);

    const onlineView = await station.getView();
    expect(onlineView.workStationStatus, 'station should be ONLINE').toBe('ONLINE');
    expect(onlineView.workStationMode, 'station should be PICKING').toBe('PICKING');

    // ----- Navigate to the outbound station page -----
    await page.evaluate(() => document.querySelector('a[href="/wms/workStation"]')?.click());
    await page.waitForURL((u) => u.pathname === '/wms/workStation/outbound', { timeout: 25_000 });
    await page.waitForSelector('input[data-testid="scanSkuCode"]', { timeout: 20_000 });

    const activeStep = () => page.locator('.picking-step--active');
    const instruction = () => page.locator('.picking-instruction__text');

    // ----- Create two orders, each landing on its own put-wall slot -----
    // Order A is created first and assigned to one slot; order B is created
    // after that so both orders become separate waves / picking orders / slots.
    const stamp = Date.now();
    await station.createOutboundOrder(`MT_E2E_${stamp}_A`, 'SKU001', 1);
    const { value: slotAInfo } = await waitForView(
      station,
      'first WAITING_BINDING slot',
      (view) =>
        allPutWallSlots(view).find(
          (slot) => slot.putWallSlotStatus === 'WAITING_BINDING'
        ) || null,
      240_000
    );
    const slotA = slotAInfo.putWallSlotCode;

    await station.createOutboundOrder(`MT_E2E_${stamp}_B`, 'SKU001', 1);
    const slotB = await waitForAnotherWaitingBindingSlot(station, slotA, 240_000);
    console.log(`[setup] two waiting-binding slots: ${slotA}, ${slotB}`);

    // Both slots await binding: step 1 with the multi-slot instruction.
    await expect(activeStep()).toHaveText('绑定容器', { timeout: 15_000 });
    await expect(instruction()).toContainText('2 个待绑定格口');

    // ----- Bind a transfer container to each slot through the UI scan input -----
    const scanInput = page.locator('input[class*="opacity-0"], input.absolute.inset-0').first();
    await expect(scanInput).toBeVisible({ timeout: 15_000 });
    const toteA = `TOTE_MT_A_${stamp}`;
    const toteB = `TOTE_MT_B_${stamp}`;
    for (const [slotCode, tote] of [
      [slotA, toteA],
      [slotB, toteB],
    ]) {
      await scanInput.fill(slotCode);
      await page.keyboard.press('Enter');
      await waitForView(
        station,
        `slot ${slotCode} selected for binding`,
        (view) => view?.putWallArea?.inputPutWallSlot === slotCode,
        10_000
      );
      // React clears the scan input after the INPUT request resolves; wait for
      // that before typing the next code so the controlled value cannot race.
      await expect(scanInput).toHaveValue('', { timeout: 10_000 });
      await scanInput.fill(tote);
      await page.keyboard.press('Enter');
      await station.waitForSlotStatus(slotCode, 'BOUND', 20_000);
      await expect(scanInput).toHaveValue('', { timeout: 10_000 });
    }
    console.log(`[bind] ${slotA} <- ${toteA}, ${slotB} <- ${toteB}`);

    const viewAfterBind = await station.getView();
    expect(putWallSlot(viewAfterBind, slotA).transferContainerCode).toBe(toteA);
    expect(putWallSlot(viewAfterBind, slotB).transferContainerCode).toBe(toteB);
    await expect(page.locator('[data-testid="bound"]').filter({ hasText: slotA })).toContainText(
      toteA,
      { timeout: 15_000 }
    );
    await expect(page.locator('[data-testid="bound"]').filter({ hasText: slotB })).toContainText(
      toteB,
      { timeout: 15_000 }
    );

    // Bound slots with no arrived container: step 2, waiting for the robot.
    await expect(activeStep()).toHaveText('商品确认', { timeout: 15_000 });
    await expect(instruction()).toContainText('等待容器到达');

    // ----- Robot delivers the shared source container (simulated) -----
    const resolveSource = (slotCode) =>
      execFileSync(
        'node',
        [path.join(__dirname, '..', 'scripts', 'get-pick-source.js'), slotCode],
        { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }
      ).trim();
    const sourceA = resolveSource(slotA);
    const sourceB = resolveSource(slotB);
    expect(
      sourceB,
      `both slots must draw from the same source container (${sourceA} vs ${sourceB})`
    ).toBe(sourceA);
    await station.containerArrived(sourceA);
    console.log(`[arrive] source container: ${sourceA}`);

    await waitForView(
      station,
      'pending tasks for both put-wall slots',
      (view) => pendingTasksForSlots(view, [slotA, slotB]).length >= 2,
      30_000
    );
    await expect(activeStep()).toHaveText('商品确认', { timeout: 15_000 });
    await expect(instruction()).toContainText('扫描商品条码');

    // ----- One scan marks both slots' tasks PROCESSING -----
    const skuInput = page.locator('input[data-testid="scanSkuCode"]');
    await skuInput.fill('SKU001');
    await page.keyboard.press('Enter');

    const { view: dispatchView } = await waitForView(
      station,
      'both slots DISPATCH with PROCESSING tasks',
      (view) => {
        const slotsOk = [slotA, slotB].every(
          (code) => putWallSlot(view, code)?.putWallSlotStatus === 'DISPATCH'
        );
        const tasksOk = [slotA, slotB].every(
          (code) => processingTasksForSlot(view, code).length > 0
        );
        return slotsOk && tasksOk;
      },
      30_000
    );

    const tasksA = processingTasksForSlot(dispatchView, slotA);
    const tasksB = processingTasksForSlot(dispatchView, slotB);
    const remainingQty = (tasks) =>
      tasks.reduce(
        (sum, t) => sum + (t.requiredQty - (t.operatedQty || 0) - (t.abnormalQty || 0)),
        0
      );
    const expectedQtyA = remainingQty(tasksA);
    const expectedQtyB = remainingQty(tasksB);
    const expectedTotal = expectedQtyA + expectedQtyB;
    expect(expectedQtyA).toBeGreaterThan(0);
    expect(expectedQtyB).toBeGreaterThan(0);

    const orderIdA = putWallSlot(dispatchView, slotA).pickingOrderId;
    const orderIdB = putWallSlot(dispatchView, slotB).pickingOrderId;
    expect(orderIdA, 'slot A must carry a picking order id').toBeTruthy();
    expect(orderIdB, 'slot B must carry a picking order id').toBeTruthy();
    expect(String(orderIdA)).not.toBe(String(orderIdB));

    // ----- UI: step 3, multi-slot instruction, target list and highlights -----
    await expect(activeStep()).toHaveText('播种', { timeout: 15_000 });
    await expect(instruction()).toHaveText(
      `将 ${expectedTotal} 件分播到 2 个格口`
    );

    const targets = page.locator('[data-testid="pickingTarget"]');
    await expect(targets).toHaveCount(2, { timeout: 15_000 });
    await expect(targets.filter({ hasText: slotA })).toContainText(String(expectedQtyA));
    await expect(targets.filter({ hasText: slotB })).toContainText(String(expectedQtyB));
    await expect(page.locator('.picking-slot--target')).toHaveCount(2);
    await expect(
      page.locator('[data-testid="dispatch"].picking-slot--target').filter({ hasText: slotA })
    ).toBeVisible();
    await expect(
      page.locator('[data-testid="dispatch"].picking-slot--target').filter({ hasText: slotB })
    ).toBeVisible();

    const slotCellA = page.locator('[data-testid="dispatch"]').filter({ hasText: slotA });
    const slotCellB = page.locator('[data-testid="dispatch"]').filter({ hasText: slotB });

    // ----- Tap slot A to pick, then again to seal -----
    await slotCellA.click();
    const viewAfterPickA = await station.waitForSlotStatus(slotA, 'WAITING_SEAL', 20_000);
    await expect(
      page.locator('[data-testid="waitingSeal"]').filter({ hasText: slotA })
    ).toBeVisible({ timeout: 15_000 });

    // Slot B still carries a PROCESSING task, so dispatch stays active for B.
    expect(
      putWallSlot(viewAfterPickA, slotB)?.putWallSlotStatus,
      'slot B must remain DISPATCH after slot A is picked'
    ).toBe('DISPATCH');
    await expect(instruction()).toHaveText(`将 ${expectedQtyB} 件放入 ${slotB}`);
    await expect(targets).toHaveCount(1);
    await expect(targets.first()).toContainText(slotB);
    await expect(page.locator('.picking-slot--target')).toHaveCount(1);

    await page.locator('[data-testid="waitingSeal"]').filter({ hasText: slotA }).click();
    await station.waitForSlotStatus(slotA, 'IDLE', 20_000);

    // ----- Tap slot B to pick, then again to seal -----
    await expect(slotCellB).toBeVisible({ timeout: 15_000 });
    await slotCellB.click();
    await station.waitForSlotStatus(slotB, 'WAITING_SEAL', 20_000);
    await expect(instruction()).toContainText(`点击格口 ${slotB} 完成封箱`);

    await page.locator('[data-testid="waitingSeal"]').filter({ hasText: slotB }).click();
    const finalView = await station.waitForSlotStatus(slotB, 'IDLE', 20_000);

    // ----- Verify via API + final UI state -----
    for (const orderId of [orderIdA, orderIdB]) {
      const resp = await station.search(
        'WPickingOrder',
        { id: String(orderId) },
        [
          { name: 'id' },
          { name: 'pickingOrderNo' },
          { name: 'pickingOrderStatus' },
        ]
      );
      const data = await resp.json();
      const order = (data.items || []).find((o) => String(o.id) === String(orderId));
      expect(order, `picking order ${orderId} should exist`).not.toBeUndefined();
      expect(order.pickingOrderStatus, `picking order ${orderId} should be PICKED`).toBe(
        'PICKED'
      );
    }

    expect(
      allPutWallSlots(finalView).filter(
        (s) => s.putWallSlotStatus === 'DISPATCH' || s.putWallSlotStatus === 'WAITING_SEAL'
      ),
      'all slots should be free after sealing both slots'
    ).toHaveLength(0);
    expect(
      skuTasks(finalView),
      'no picking tasks may remain after sealing both slots'
    ).toHaveLength(0);
    expect(
      finalView.chooseArea ?? null,
      'station focus must clear when no work remains'
    ).toBeNull();
    await expect(activeStep()).toHaveCount(0);
    await expect(targets).toHaveCount(0);
    await expect(instruction()).toContainText('暂无待拣任务');
    await expect(instruction()).not.toContainText('分播');
    await expect(instruction()).not.toContainText('封箱');
  });
});
