import type { WorkLocationViews } from "@/pages/wms/station/event-loop/types"
import MaterialRack from "@/pages/wms/station/widgets/common/Shelf"
import React from "react"
import type { OperationProps } from "@/pages/wms/station/instances/types"
import { useWorkStation } from "@/pages/wms/station/state"

export interface ContainerHandlerConfirmProps {
    workLocationCode: string
}

const MaterialHandler = (
    props: OperationProps<WorkLocationViews, ContainerHandlerConfirmProps>
) => {
    const { workStationEvent } = useWorkStation()

    const workLocationViews =
        workStationEvent?.workLocationArea?.workLocationViews || []
    // A workstation can define several work locations; the arrived container may
    // not sit on the first slot of the first enabled view, so look it up instead
    // of assuming index 0.
    // The view lives in the MobX store, so workLocationSlots is an ObservableArray.
    // Array.isArray() is false for those and native flatMap would keep the array
    // nested instead of flattening it — copy each slot list into a real array.
    const slots = workLocationViews
        .filter((view) => view.enable)
        .flatMap((view) => Array.from(view.workLocationSlots || []))
    const activeSlot = slots.find((slot) => slot.arrivedContainer)

    return (
        <MaterialRack
            arrivedContainer={activeSlot?.arrivedContainer}
            activeSlotCodes={activeSlot?.activeSlotCodes}
        />
    )
}

export default MaterialHandler
