/**
 * Seed / repair the Open WES dev environment so the outbound picking pipeline
 * can run end-to-end. Idempotent — safe to run repeatedly.
 *
 * Fixes / creates (all via direct SQL unless noted):
 *   1. w_warehouse_area enum values: type=STORAGE_AREA, use=PICK, work_type=ROBOT
 *      (hand-seeded AREA001 used illegal enum strings that broke Hibernate reads)
 *   2. w_sku_batch_attribute row for SKU001 (was empty -> broke pre-allocate cache)
 *   3. w_sku_batch_stock.version = 0 (null version broke @Version optimistic locking)
 *   4. w_container + w_container_stock + w_location for the pick source CTN001
 *   5. Put-wall PW01 bound to workstation 1 with N IDLE slots (via real API)
 *   6. Workstation 1 picking config: putWallSlotFields.tobeOperatedQty displayed
 *      and explicit put-wall tag colors (via real API, so the config cache is
 *      evicted). Without this the station view carries the default config in
 *      which every task field is hidden and the wall renders no quantity.
 *
 * Usage: node seed-env.js [putWallSlotCount] [putWallCode] [containerCode]
 */
const { execFileSync } = require('child_process');
const path = require('path');
const JDBC_JAR =
  process.env.MYSQL_JDBC_JAR ||
  'C:/Users/niekang/.gradle/caches/modules-2/files-2.1/com.mysql/mysql-connector-j/8.3.0/1cc7fa5d61f4bbc113531a4ba6d85d41cf3d57e1/mysql-connector-j-8.3.0.jar';
const BASE = process.env.API_URL || 'http://localhost:8090';
const STATION_ID = process.env.TEST_WORKSTATION_ID || '1';
const BATCH_ATTRIBUTE_ID = 7492941805684523009n; // fixed id used across scripts

/**
 * Picking-station config the station E2E asserts against. The defaults built by
 * WorkStationConfigDTO.PickingStationConfigDTO initialize every task field with
 * display=false, so the put wall has no value to show; display tobeOperatedQty
 * explicitly. Tag colors are the initialize() defaults, pinned here so the UI
 * contract test can rely on them.
 */
const PICKING_STATION_CONFIG = {
  emptyToteRecycle: false,
  leftPutWallDisplayOrder: 'LEFT_TO_RIGHT',
  rightPutWallDisplayOrder: 'LEFT_TO_RIGHT',
  putWallTagConfig: {
    waitingBinding: { color: 'BLUE', mode: 'ON', updown: 'UNTAPABLE' },
    dispatch: { color: 'GREEN', mode: 'ON', updown: 'TAPABLE' },
    waitingSeal: { color: 'BLUE', mode: 'FLASH', updown: 'TAPABLE' },
    disabled: { color: 'GRAY', mode: 'ON', updown: 'UNTAPABLE' },
    selected: { color: 'GREEN', mode: 'ON', updown: 'TAPABLE' },
    optional: { color: 'BLUE', mode: 'ON', updown: 'TAPABLE' },
  },
  putWallSlotFields: [
    { fieldName: 'maxPriority', fieldDesc: '优先级', fieldValue: '', display: false, color: 'black', bold: false },
    { fieldName: 'requiredQty', fieldDesc: '出库数量', fieldValue: '', display: false, color: 'black', bold: false },
    { fieldName: 'tobeOperatedQty', fieldDesc: '拣货数量', fieldValue: '', display: true, color: 'black', bold: false },
    { fieldName: 'operatedQty', fieldDesc: '已拣货数量', fieldValue: '', display: false, color: 'black', bold: false },
  ],
};

function sql(stmt) {
  return execFileSync('java', ['-cp', `.;${JDBC_JAR}`, 'SqlRunner', stmt], {
    cwd: __dirname,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function rowCount(stmt) {
  const line = sql(stmt).split('\n').filter(Boolean).find((l) => /^\d+$/.test(l.trim()));
  return Number(line);
}

function nextId() {
  return (BigInt(Date.now()) << 22n) + BigInt(Math.floor(Math.random() * 100));
}

async function login() {
  const resp = await fetch(`${BASE}/user/api/auth/signin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: process.env.TEST_USERNAME || 'admin', password: process.env.TEST_PASSWORD || '123456' }),
  });
  if (!resp.ok) throw new Error(`Login failed: ${resp.status} ${await resp.text()}`);
  const body = await resp.json();
  return body.token || body.access_token || body.data?.token;
}

function fixWarehouseArea() {
  const row = sql(`SELECT COUNT(*) FROM w_warehouse_area WHERE id=1`).split('\n').filter(Boolean).find((l) => /^\d+$/.test(l.trim()));
  if (Number(row) === 0) {
    throw new Error('w_warehouse_area id=1 not found — seed the base warehouse/area first');
  }
  sql(`UPDATE w_warehouse_area SET warehouse_area_type='STORAGE_AREA', warehouse_area_use='PICK', warehouse_area_work_type='ROBOT', enable=1 WHERE id=1`);
  console.log('[area] fixed enum values on w_warehouse_area id=1');
}

function seedBatchAttribute() {
  if (rowCount(`SELECT COUNT(*) FROM w_sku_batch_attribute WHERE sku_id=1`) === 0) {
    const now = Date.now();
    sql(
      `INSERT INTO w_sku_batch_attribute (id, create_time, create_user, update_time, update_user, batch_no, sku_id, sku_attributes) ` +
        `VALUES (${BATCH_ATTRIBUTE_ID}, ${now}, 'admin', ${now}, 'admin', 'BATCH001', 1, '{}')`
    );
    console.log('[batch_attr] created w_sku_batch_attribute for sku_id=1');
  } else {
    console.log('[batch_attr] already exists');
  }
  // Link the batch-stock row referenced by the seeded CTN001 container stock
  // (sku_batch_stock_id=1). Updating every row for the SKU collides with the
  // unique index on (sku_batch_attribute_id, warehouse_area_id) as soon as the
  // environment has extra batch rows from earlier runs.
  sql(`UPDATE w_sku_batch_stock SET sku_batch_attribute_id=${BATCH_ATTRIBUTE_ID} WHERE sku_id=1 AND id=1`);
  sql(`UPDATE w_sku_batch_stock SET version=0 WHERE version IS NULL`);
  console.log('[stock] linked batch attribute + repaired version');
}

function seedContainerStock(containerCode, qty) {
  const now = Date.now();
  // Container's constructor dereferences containerSlots (Container.java), so the
  // JSON column must never be NULL for containers used by the picking flow.
  const slotsJson =
    `[{"face": "FACE1", "children": [], "emptySlot": false, ` +
    `"locationCode": "LOC-${containerCode}-SLOT1", "occupationRatio": 1, ` +
    `"containerSlotCode": "SLOT1", "containerSlotSpecCode": "SLOT1"}]`;
  if (rowCount(`SELECT COUNT(*) FROM w_container WHERE container_code='${containerCode}'`) === 0) {
    const cid = nextId();
    sql(
      `INSERT INTO w_container (id, create_time, create_user, update_time, update_user, ` +
        `container_code, container_slot_num, container_spec_code, container_status, empty_container, ` +
        `empty_slot_num, location_code, location_type, locked, opened, warehouse_area_id, ` +
        `warehouse_code, warehouse_logic_id, version, container_slots) VALUES ` +
        `(${cid}, ${now}, 'admin', ${now}, 'admin', '${containerCode}', 1, 'TOTE_SPEC', 'IN_SIDE', 0, ` +
        `1, 'LOC-${containerCode}', 'RACK', 0, 0, 1, 'WH001', 0, 0, '${slotsJson}')`
    );
    console.log(`[container] created ${containerCode}`);
  } else {
    sql(
      `UPDATE w_container SET container_slots='${slotsJson}' ` +
        `WHERE container_code='${containerCode}' AND container_slots IS NULL`
    );
  }
  if (rowCount(`SELECT COUNT(*) FROM w_container_stock WHERE container_code='${containerCode}'`) === 0) {
    const csid = nextId();
    sql(
      `INSERT INTO w_container_stock (id, create_time, create_user, update_time, update_user, ` +
        `available_qty, box_no, box_stock, container_code, container_face, container_id, container_slot_code, ` +
        `frozen_qty, no_outbound_locked_qty, outbound_locked_qty, sku_batch_attribute_id, sku_batch_stock_id, ` +
        `sku_id, total_qty, version, warehouse_code) VALUES ` +
        `(${csid}, ${now}, 'admin', ${now}, 'admin', ${qty}, 'BOX1', 1, '${containerCode}', 'FACE1', ` +
        `(SELECT id FROM w_container WHERE container_code='${containerCode}'), 'SLOT1', ` +
        `0, 0, 0, ${BATCH_ATTRIBUTE_ID}, 1, 1, ${qty}, 0, 'WH001')`
    );
    console.log(`[container_stock] created ${containerCode} qty=${qty}`);
  }
  if (rowCount(`SELECT COUNT(*) FROM w_location WHERE shelf_code='${containerCode}'`) === 0) {
    const lid = nextId();
    sql(
      `INSERT INTO w_location (id, create_time, create_user, update_time, update_user, ` +
        `aisle_code, heat, location_code, location_status, location_type, occupied, position, shelf_code, ` +
        `version, warehouse_area_id, warehouse_code) VALUES ` +
        `(${lid}, ${now}, 'admin', ${now}, 'admin', 'AISLE1', 'A', 'LOC-${containerCode}', 'PUT_AWAY_PUT_DOWN', ` +
        `'RACK', 1, '{}', '${containerCode}', 0, 1, 'WH001')`
    );
    console.log(`[location] created LOC-${containerCode}`);
  }
}

async function seedPutWall(token, slotCount, putWallCode) {
  if (rowCount(`SELECT COUNT(*) FROM w_put_wall WHERE put_wall_code='${putWallCode}'`) > 0) {
    console.log(`[putwall] ${putWallCode} already exists`);
    return;
  }
  // Ensure container specs referenced by the put wall / tote exist.
  const specs = [
    { code: 'PWS_SPEC', type: 'PUT_WALL' },
    { code: 'TOTE_SPEC', type: 'TRANSFER_CONTAINER' },
  ];
  const now = Date.now();
  // ContainerSpec.getContainerSlotSpecsByFace streams over this list, so the
  // JSON column must not be NULL (see queryContainerLayout / CONTAINER_ARRIVED).
  const slotSpecsJson =
    `[{"bay": 1, "face": "FACE1", "level": 1, "width": 300, "height": 400, ` +
    `"length": 300, "locBay": 1, "volume": 5000, "children": [], "locLevel": 1, ` +
    `"containerSlotSpecCode": "SLOT1"}]`;
  for (const s of specs) {
    if (rowCount(`SELECT COUNT(*) FROM w_container_spec WHERE container_spec_code='${s.code}'`) === 0) {
      const id = nextId();
      sql(
        `INSERT INTO w_container_spec (id, create_time, create_user, update_time, update_user, ` +
          `container_slot_num, container_spec_code, container_spec_name, container_type, ` +
          `height, length, volume, width, warehouse_code, container_slot_specs) VALUES ` +
          `(${id}, ${now}, 'admin', ${now}, 'admin', 1, '${s.code}', '${s.name}', '${s.type}', ` +
          `400, 300, 5000, 300, 'WH001', '${slotSpecsJson}')`
      );
    } else {
      sql(
        `UPDATE w_container_spec SET container_slot_specs='${slotSpecsJson}' ` +
          `WHERE container_spec_code='${s.code}' AND container_slot_specs IS NULL`
      );
    }
  }

  const slots = [];
  for (let i = 1; i <= slotCount; i++) {
    slots.push({
      putWallSlotCode: `${putWallCode}_S${i}`,
      ptlTag: `PTL_${i}`,
      face: 'LEFT',
      level: String(((i - 1) % 2) + 1),
      bay: String(Math.ceil(i / 2)),
      locLevel: ((i - 1) % 2) + 1,
      locBay: Math.ceil(i / 2),
      enable: true,
      putWallSlotStatus: 'IDLE',
    });
  }
  const dto = {
    warehouseCode: 'WH001',
    workStationId: 1,
    putWallCode,
    putWallName: 'Smoke Test Put Wall',
    containerSpecCode: 'PWS_SPEC',
    location: 'TEST-LOCATION',
    enable: true,
    putWallStatus: 'IDLE',
    displayOrder: 'LEFT_TO_RIGHT',
    putWallSlots: slots,
  };
  const resp = await fetch(`${BASE}/wms/basic/putWall/createOrUpdate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(dto),
  });
  const text = await resp.text();
  if (!resp.ok) throw new Error(`Put wall creation failed: ${resp.status} ${text}`);
  console.log(`[putwall] created ${putWallCode} with ${slotCount} slots`);
}

/**
 * Drop the cached WorkStationConfig before reading it. `findByWorkStationId`
 * is @Cacheable, so a null cached before the first seed would otherwise hide
 * an existing row and make the subsequent save insert a duplicate.
 */
function clearStationConfigCache() {
  try {
    execFileSync('node', [path.join(__dirname, 'redis-del.js'), `_station:work:config:cache::${STATION_ID}`], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (e) {
    console.log(`[station_config] cache clear skipped: ${e.message}`);
  }
}

/**
 * WES business errors come back as HTTP 200 with {status, msg, description};
 * an unchecked save would report success while persisting nothing.
 */
function throwIfApiError(text, label) {
  if (!text) return;
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return;
  }
  if (parsed && parsed.status && parsed.msg) {
    throw new Error(`${label} failed: ${parsed.status} ${parsed.description || parsed.msg}`);
  }
}

/**
 * Upsert the picking-station config through the real API so @CacheEvict on
 * save runs. Preserves any other settings already stored on the row.
 */
async function seedStationConfig(token) {
  clearStationConfigCache();
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const getResp = await fetch(`${BASE}/wms/basic/work/station/config/get/${STATION_ID}`, {
    method: 'POST',
    headers,
  });
  const getText = await getResp.text();
  if (!getResp.ok) throw new Error(`Station config get failed: ${getResp.status} ${getText}`);
  throwIfApiError(getText, 'Station config get');
  const existing = JSON.parse(getText);

  const dto = { ...existing, workStationId: Number(STATION_ID) };
  dto.pickingStationConfig = {
    ...(existing.pickingStationConfig || {}),
    emptyToteRecycle: existing.pickingStationConfig?.emptyToteRecycle ?? false,
    leftPutWallDisplayOrder:
      existing.pickingStationConfig?.leftPutWallDisplayOrder || PICKING_STATION_CONFIG.leftPutWallDisplayOrder,
    rightPutWallDisplayOrder:
      existing.pickingStationConfig?.rightPutWallDisplayOrder || PICKING_STATION_CONFIG.rightPutWallDisplayOrder,
    putWallTagConfig: PICKING_STATION_CONFIG.putWallTagConfig,
    putWallSlotFields: PICKING_STATION_CONFIG.putWallSlotFields,
  };

  const saveResp = await fetch(`${BASE}/wms/basic/work/station/createOrUpdateStationConfig`, {
    method: 'POST',
    headers,
    body: JSON.stringify(dto),
  });
  const saveText = await saveResp.text();
  if (!saveResp.ok) throw new Error(`Station config save failed: ${saveResp.status} ${saveText}`);
  throwIfApiError(saveText, 'Station config save');

  // The save is async through the gateway/DB cache; read it back and fail loudly
  // if the displayed-field flag did not stick (that would silently empty the wall).
  const verifyResp = await fetch(`${BASE}/wms/basic/work/station/config/get/${STATION_ID}`, {
    method: 'POST',
    headers,
  });
  const verify = await verifyResp.json();
  const qtyField = (verify.pickingStationConfig?.putWallSlotFields || []).find(
    (field) => field.fieldName === 'tobeOperatedQty'
  );
  if (!qtyField?.display) {
    throw new Error('Station config save did not persist putWallSlotFields.tobeOperatedQty.display=true');
  }
  console.log(`[station_config] workstation ${STATION_ID}: tobeOperatedQty displayed, tag colors pinned`);
}

(async () => {
  const slotCount = Number(process.argv[2] || 4);
  const putWallCode = process.argv[3] || 'PW01';
  const containerCode = process.argv[4] || 'CTN001';
  const qty = Number(process.argv[5] || 100);

  fixWarehouseArea();
  seedBatchAttribute();
  seedContainerStock(containerCode, qty);
  const token = await login();
  await seedPutWall(token, slotCount, putWallCode);
  await seedStationConfig(token);

  console.log('\n[verify]');
  console.log(sql(`SELECT id, warehouse_area_type, warehouse_area_use, warehouse_area_work_type FROM w_warehouse_area WHERE id=1`));
  console.log(sql(`SELECT container_code, available_qty FROM w_container_stock WHERE container_code='${containerCode}'`));
  console.log(sql(`SELECT put_wall_code, put_wall_status, work_station_id, enable FROM w_put_wall`));
  console.log(sql(`SELECT put_wall_slot_code, put_wall_slot_status FROM w_put_wall_slot ORDER BY put_wall_slot_code`));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
