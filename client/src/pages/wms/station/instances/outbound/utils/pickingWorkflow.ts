import type {
    OperationTaskDTOS,
    PutWallSlotsItem,
    WorkStationView
} from "@/pages/wms/station/event-loop/types"

/**
 * Current step of the picking workflow, derived from the station's physical
 * state rather than from `chooseArea`. `chooseArea` only records which panel is
 * focused (and the server may set PUT_WALL_AREA for binding, dispatching, or
 * simply as a leftover selection), so it cannot be used to decide which step is
 * active.
 */
export type PickingStage = "bind" | "pick" | "dispatch" | "seal" | "idle"

export interface PickingWorkflow {
    stage: PickingStage
    /** 0 = bind container, 1 = confirm product, 2 = sow, -1 = idle */
    activeStepIndex: number
    waitingBindingSlotCodes: string[]
    dispatchSlotCodes: string[]
    waitingSealSlotCodes: string[]
    hasArrivedContainer: boolean
    hasPendingTasks: boolean
    hasProcessingTasks: boolean
}

const STEP_INDEX: Record<PickingStage, number> = {
    bind: 0,
    pick: 1,
    dispatch: 2,
    seal: 2,
    idle: -1
}

const toArray = <T,>(value: ArrayLike<T> | undefined | null): T[] =>
    value ? Array.from(value) : []

const isProcessingStatus = (status: unknown): boolean =>
    status === undefined ||
    status === 0 ||
    status === "0" ||
    status === "PROCESSING"

const remainingQty = (task: OperationTaskDTOS): number => {
    const value = Number(task.toBeOperatedQty)
    return Number.isNaN(value) ? 0 : value
}

const collectSlots = (view?: WorkStationView): PutWallSlotsItem[] => {
    const slots: PutWallSlotsItem[] = []
    toArray(view?.putWallArea?.putWallViews).forEach((wall) => {
        toArray(wall.putWallSlots).forEach((slot) => {
            slots.push(slot)
        })
    })
    return slots
}

const collectTasks = (view?: WorkStationView): OperationTaskDTOS[] => {
    const tasks: OperationTaskDTOS[] = []
    toArray(view?.skuArea?.operationViews).forEach((item) => {
        toArray(item.operationTaskDTOs).forEach((task) => {
            tasks.push(task)
        })
    })
    return tasks
}

const hasArrivedContainer = (view?: WorkStationView): boolean =>
    toArray(view?.workLocationArea?.workLocationViews).some((location) =>
        toArray(location.workLocationSlots).some((slot) =>
            Boolean(slot?.arrivedContainer)
        )
    )

export const derivePickingWorkflow = (
    view?: WorkStationView
): PickingWorkflow => {
    const enabledSlots = collectSlots(view).filter(
        (slot) => slot.enable !== false
    )
    const waitingBindingSlotCodes = enabledSlots
        .filter((slot) => slot.putWallSlotStatus === "WAITING_BINDING")
        .map((slot) => slot.putWallSlotCode)
    const dispatchSlotCodes = enabledSlots
        .filter((slot) => slot.putWallSlotStatus === "DISPATCH")
        .map((slot) => slot.putWallSlotCode)
    const waitingSealSlotCodes = enabledSlots
        .filter((slot) => slot.putWallSlotStatus === "WAITING_SEAL")
        .map((slot) => slot.putWallSlotCode)
    const hasBoundSlots = enabledSlots.some(
        (slot) => slot.putWallSlotStatus === "BOUND"
    )

    const tasks = collectTasks(view)
    const processingTasks = tasks.filter(
        (task) => isProcessingStatus(task.taskStatus) && remainingQty(task) > 0
    )
    const pendingTasks = tasks.filter(
        (task) => !isProcessingStatus(task.taskStatus) && remainingQty(task) > 0
    )
    const arrivedContainer = hasArrivedContainer(view)

    const pendingNeedsBinding = pendingTasks.some(
        (task) =>
            task.targetLocationCode !== undefined &&
            waitingBindingSlotCodes.includes(task.targetLocationCode)
    )

    let stage: PickingStage = "idle"
    if (processingTasks.length > 0 || dispatchSlotCodes.length > 0) {
        stage = "dispatch"
    } else if (waitingSealSlotCodes.length > 0) {
        stage = "seal"
    } else if (arrivedContainer && pendingTasks.length > 0) {
        stage = pendingNeedsBinding ? "bind" : "pick"
    } else if (waitingBindingSlotCodes.length > 0) {
        stage = "bind"
    } else if (hasBoundSlots) {
        // Tote is bound; waiting for the robot to deliver the source container.
        stage = "pick"
    }

    return {
        stage,
        activeStepIndex: STEP_INDEX[stage],
        waitingBindingSlotCodes,
        dispatchSlotCodes,
        waitingSealSlotCodes,
        hasArrivedContainer: arrivedContainer,
        hasPendingTasks: pendingTasks.length > 0,
        hasProcessingTasks: processingTasks.length > 0
    }
}
