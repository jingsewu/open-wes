import test from "node:test"
import assert from "node:assert/strict"

import { derivePickingWorkflow } from "../src/pages/wms/station/instances/outbound/utils/pickingWorkflow.ts"

const slot = (putWallSlotCode, putWallSlotStatus, extra = {}) => ({
    putWallSlotCode,
    putWallSlotStatus,
    enable: true,
    level: "1",
    bay: "1",
    locLevel: 1,
    locBay: 1,
    face: "A",
    ...extra
})

const wallView = (slots) => ({
    putWallArea: {
        putWallViews: [{ location: "LEFT", putWallSlots: slots }]
    }
})

const task = (extra = {}) => ({
    id: "1",
    requiredQty: 5,
    operatedQty: 0,
    toBeOperatedQty: 5,
    taskStatus: "NEW",
    targetLocationCode: "PS-1",
    sourceContainerCode: "CTN-1",
    sourceContainerFace: "FACE1",
    sourceContainerSlot: "SLOT1",
    ...extra
})

const skuView = (tasks) => ({
    skuArea: {
        scanCode: "",
        operationViews: [
            {
                skuMainDataDTO: { skuCode: "SKU001" },
                operationTaskDTOs: tasks
            }
        ]
    }
})

const arrivedView = () => ({
    workLocationArea: {
        workLocationViews: [
            {
                enable: true,
                workLocationCode: "JH01",
                workLocationSlots: [
                    {
                        enable: true,
                        slotCode: "LOC-1",
                        workLocationCode: "JH01",
                        arrivedContainer: {
                            containerCode: "CTN-1",
                            face: "FACE1",
                            processStatus: "PROCESSING"
                        }
                    }
                ]
            }
        ]
    }
})

test("stale PUT_WALL_AREA with only BOUND slots is a pick/wait stage, never dispatch", () => {
    const view = {
        chooseArea: "PUT_WALL_AREA",
        ...wallView([slot("PS-1", "BOUND"), slot("PS-2", "BOUND")]),
        ...skuView([])
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "pick")
    assert.equal(workflow.activeStepIndex, 1)
    assert.equal(workflow.hasArrivedContainer, false)
    assert.equal(workflow.hasPendingTasks, false)
    assert.deepEqual(workflow.waitingBindingSlotCodes, [])
    assert.deepEqual(workflow.dispatchSlotCodes, [])
})

test("idle wall does not claim dispatch even when the focused area is PUT_WALL_AREA", () => {
    const view = {
        chooseArea: "PUT_WALL_AREA",
        ...wallView([slot("PS-1", "IDLE"), slot("PS-2", "WAITING_BINDING", { enable: false })]),
        ...skuView([])
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "idle")
    assert.equal(workflow.activeStepIndex, -1)
    assert.deepEqual(workflow.waitingBindingSlotCodes, [])
})

test("WAITING_BINDING slot selects the bind stage and reports its slot codes", () => {
    const view = {
        chooseArea: "PUT_WALL_AREA",
        ...wallView([
            slot("PS-1", "WAITING_BINDING"),
            slot("PS-2", "IDLE")
        ]),
        ...skuView([])
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "bind")
    assert.equal(workflow.activeStepIndex, 0)
    assert.deepEqual(workflow.waitingBindingSlotCodes, ["PS-1"])
})

test("arrived container with pending tasks selects the pick stage", () => {
    const view = {
        chooseArea: "SKU_AREA",
        ...wallView([slot("PS-1", "BOUND")]),
        ...skuView([task()]),
        ...arrivedView()
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "pick")
    assert.equal(workflow.activeStepIndex, 1)
    assert.equal(workflow.hasArrivedContainer, true)
    assert.equal(workflow.hasPendingTasks, true)
})

test("arrived container whose pending tasks target a WAITING_BINDING slot must bind first", () => {
    const view = {
        ...wallView([slot("PS-1", "WAITING_BINDING")]),
        ...skuView([task({ targetLocationCode: "PS-1" })]),
        ...arrivedView()
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "bind")
    assert.equal(workflow.activeStepIndex, 0)
})

test("processing tasks with a DISPATCH slot select the dispatch stage", () => {
    const view = {
        chooseArea: "PUT_WALL_AREA",
        ...wallView([slot("PS-1", "DISPATCH")]),
        ...skuView([task({ taskStatus: "PROCESSING" })]),
        ...arrivedView()
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "dispatch")
    assert.equal(workflow.activeStepIndex, 2)
    assert.deepEqual(workflow.dispatchSlotCodes, ["PS-1"])
})

test("dispatch takes priority over an unrelated WAITING_BINDING slot", () => {
    const view = {
        ...wallView([
            slot("PS-1", "DISPATCH"),
            slot("PS-2", "WAITING_BINDING")
        ]),
        ...skuView([task({ taskStatus: "PROCESSING", targetLocationCode: "PS-1" })]),
        ...arrivedView()
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "dispatch")
    assert.equal(workflow.activeStepIndex, 2)
})

test("WAITING_SEAL slot selects the seal stage without claiming a dispatch slot", () => {
    const view = {
        ...wallView([slot("PS-1", "WAITING_SEAL")]),
        ...skuView([])
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "seal")
    assert.equal(workflow.activeStepIndex, 2)
    assert.deepEqual(workflow.waitingSealSlotCodes, ["PS-1"])
    assert.deepEqual(workflow.dispatchSlotCodes, [])
})

test("empty view is idle", () => {
    const workflow = derivePickingWorkflow(undefined)

    assert.equal(workflow.stage, "idle")
    assert.equal(workflow.activeStepIndex, -1)
})

test("MobX-like ObservableArray task lists are handled without nesting", () => {
    const observableArray = (items) => ({
        forEach: (fn) => items.forEach(fn),
        map: (fn) => items.map(fn),
        [Symbol.iterator]: function* () {
            yield* items
        },
        get length() {
            return items.length
        }
    })
    const view = {
        ...wallView([slot("PS-1", "DISPATCH")]),
        ...skuView(observableArray([task({ taskStatus: "PROCESSING" })]))
    }

    const workflow = derivePickingWorkflow(view)

    assert.equal(workflow.stage, "dispatch")
})
