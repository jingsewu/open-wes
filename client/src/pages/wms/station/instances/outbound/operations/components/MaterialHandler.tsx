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
    const { workStationEvent, onActionDispatch } = useWorkStation()

    const workLocationViews =
        workStationEvent?.workLocationArea?.workLocationViews || []
    // A workstation can define several work locations; the arrived container may
    // not sit on the first slot of the first enabled view, so look it up instead
    // of assuming index 0.
    const slots = workLocationViews
        .filter((view) => view.enable)
        .flatMap((view) => view.workLocationSlots || [])
    const activeSlot = slots.find((slot) => slot.arrivedContainer)

    return (
        <MaterialRack
            onActionDispatch={onActionDispatch}
            arrivedContainer={activeSlot?.arrivedContainer}
            activeSlotCodes={activeSlot?.activeSlotCodes}
        />
    )
}

export default MaterialHandler
