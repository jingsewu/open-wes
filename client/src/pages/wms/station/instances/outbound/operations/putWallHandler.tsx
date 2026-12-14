import React, { useImperativeHandle } from "react"

import type { OperationProps } from "@/pages/wms/station/instances/types"
import PutWall from "@/pages/wms/station/widgets/PutWall"
import type { PutWallProps } from "../../../widgets/PutWall/types"
import { observer, useWorkStation } from "../../../state"
import { summarizePickingTargets } from "../utils/pickingTargets"
import { derivePickingWorkflow } from "../utils/pickingWorkflow"

type PutWallHandlerProps = Pick<
    PutWallProps,
    "putWallDisplayStyle" | "putWallViews" | "putWallTagConfigDTO"
>

const PutWallHandler = observer(
    (props: OperationProps<PutWallHandlerProps, any>) => {
        const { refs, isActive } = props
        const { workStationEvent } = useWorkStation()

        const { targets } = summarizePickingTargets(workStationEvent)
        const workflow = derivePickingWorkflow(workStationEvent)

        // Highlight the slots the operator must touch next: the scanned
        // SKU's destinations while sowing, the slots to bind while binding,
        // and the slots to seal while sealing.
        let targetSlotCodes: string[] = []
        if (workflow.stage === "bind") {
            targetSlotCodes = workflow.waitingBindingSlotCodes
        } else if (workflow.stage === "seal") {
            targetSlotCodes = workflow.waitingSealSlotCodes
        } else if (workflow.stage === "dispatch") {
            targetSlotCodes = targets
                .filter((target) => target.matched && target.slotCode)
                .map((target) => target.slotCode as string)
        }

        // The target rail only carries meaning while sowing; hide it in the
        // bind / seal / idle stages instead of showing an empty placeholder.
        const visibleTargets =
            workflow.stage === "dispatch" || targets.length > 0
                ? targets
                : undefined

        const value = {
            putWallViews: workStationEvent?.putWallArea?.putWallViews || [],
            putWallDisplayStyle:
                workStationEvent?.putWallArea?.putWallDisplayStyle,
            putWallTagConfigDTO:
                workStationEvent?.putWallArea?.putWallTagConfigDTO || {},
            chooseType: workStationEvent?.chooseArea
        }

        useImperativeHandle(refs, () => value)

        return (
            <PutWall
                targets={visibleTargets}
                targetSlotCodes={targetSlotCodes}
                isActive={isActive}
            />
        )
    }
)

export default PutWallHandler
