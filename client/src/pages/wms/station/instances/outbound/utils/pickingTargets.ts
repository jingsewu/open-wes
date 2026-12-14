import type {
    PickingViewItem,
    PutWallSlotsItem,
    PutWallViewsItem,
    WorkStationView
} from "@/pages/wms/station/event-loop/types"
import { ProcessStatusEnum } from "@/pages/wms/station/event-loop/types"

/**
 * One put-wall slot the currently scanned SKU must be sowed into.
 *
 * A single scan can fan out into several slots (the same SKU is shared by
 * multiple orders on the wall), so the picking screen shows the whole list
 * instead of a single destination.
 */
export interface PickingTarget {
    key: string
    slotCode?: string
    transferContainerCode?: string
    qty: number
    wallLocation?: "LEFT" | "RIGHT"
    matched: boolean
    locLevel?: number
    locBay?: number
}

export interface PickingTargetSummary {
    activeSku?: PickingViewItem
    scannedSkuCode?: string
    targets: PickingTarget[]
    totalQty: number
}

const isProcessingTask = (
    status: ProcessStatusEnum | string | undefined
): boolean =>
    status === undefined ||
    status === ProcessStatusEnum.PROCESSING ||
    status === "PROCESSING" ||
    String(status) === String(ProcessStatusEnum.PROCESSING)

const toArray = <T,>(value: ArrayLike<T> | undefined | null): T[] =>
    value ? Array.from(value) : []

/**
 * The station view stores MobX ObservableArrays. Array.isArray() is false for
 * those and native flatMap would keep them nested, so copy every level into a
 * real array before grouping.
 */
export const summarizePickingTargets = (
    view?: WorkStationView
): PickingTargetSummary => {
    const operationViews = toArray(view?.skuArea?.operationViews)

    // The scanned SKU is the view whose tasks are being processed; fall back to
    // the first pending view when no task has been started yet.
    const activeSku =
        operationViews.find((item) =>
            toArray(item.operationTaskDTOs).some((task) =>
                isProcessingTask(task.taskStatus)
            )
        ) || operationViews[0]

    const tasks = toArray(activeSku?.operationTaskDTOs)
    const walls = toArray(view?.putWallArea?.putWallViews)
    const slots: Array<{ slot: PutWallSlotsItem; wall: PutWallViewsItem }> = []

    walls.forEach((wall) => {
        toArray(wall.putWallSlots).forEach((slot) => {
            slots.push({ slot, wall })
        })
    })

    const groups = new Map<string, PickingTarget>()

    tasks.forEach((task) => {
        if (!isProcessingTask(task.taskStatus)) return

        const qty = Number(task.toBeOperatedQty) || 0
        if (qty <= 0) return

        // targetLocationCode is the put-wall slot the server assigned; the
        // transfer container is only a fallback for older station payloads.
        const slotCode = task.targetLocationCode
        const transferContainerCode = task.targetContainerCode
        if (!slotCode && !transferContainerCode) return

        const match = slotCode
            ? slots.find(
                  ({ slot }) => slot.putWallSlotCode === slotCode
              )
            : slots.find(
                  ({ slot }) =>
                      !!transferContainerCode &&
                      slot.transferContainerCode === transferContainerCode
              )

        const key = slotCode || transferContainerCode || task.id || ""
        const existing = groups.get(key)
        if (existing) {
            existing.qty += qty
            return
        }

        groups.set(key, {
            key,
            slotCode: slotCode || match?.slot.putWallSlotCode,
            transferContainerCode,
            qty,
            wallLocation: match?.wall.location,
            matched: Boolean(match),
            locLevel: match?.slot.locLevel,
            locBay: match?.slot.locBay
        })
    })

    const targets = Array.from(groups.values()).sort((a, b) => {
        if (a.matched !== b.matched) return a.matched ? -1 : 1
        if (a.wallLocation !== b.wallLocation) {
            return (a.wallLocation || "").localeCompare(
                b.wallLocation || ""
            )
        }
        if ((a.locLevel ?? 0) !== (b.locLevel ?? 0)) {
            return (b.locLevel ?? 0) - (a.locLevel ?? 0)
        }
        return (a.locBay ?? 0) - (b.locBay ?? 0)
    })

    return {
        activeSku,
        scannedSkuCode: view?.skuArea?.scanCode,
        targets,
        totalQty: targets.reduce((sum, target) => sum + target.qty, 0)
    }
}
