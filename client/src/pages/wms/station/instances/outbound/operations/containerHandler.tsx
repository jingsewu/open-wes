import React from "react"

import {
    DevicePhysicalType,
    PutWallSlotStatus,
    WorkLocationArea
} from "@/pages/wms/station/event-loop/types"
import MaterialHandler from "@/pages/wms/station/instances/outbound/operations/components/MaterialHandler"
import type { OperationProps } from "@/pages/wms/station/instances/types"
import EmptyImage from "@/pages/wms/station/instances/outbound/operations/components/EmptyImage"
import EmptyContainer from "@/pages/wms/station/instances/outbound/operations/components/EmptyContainer"
import { useWorkStation, observer } from "../../../state"

export interface ContainerHandlerProps {
    workLocationArea: WorkLocationArea
}

export interface ContainerHandlerConfirmProps {
    containerCode: string
}

const ContainerHandler = observer(
    (props: OperationProps<WorkLocationArea, ContainerHandlerConfirmProps>) => {
        const { workStationEvent } = useWorkStation()

        const workLocationViews =
            workStationEvent?.workLocationArea?.workLocationViews || []
        const containerViews = workLocationViews.find((item) => item.enable)
        const workLocationType = containerViews?.workLocationType || DevicePhysicalType.DEFAULT

        const isRobotOrBufferType = [
            DevicePhysicalType.ROBOT,
            DevicePhysicalType.BUFFER_SHELVING
        ].includes(workLocationType)

        const hasArrivedContainer = workLocationViews.some((view) =>
            (view.workLocationSlots || []).some(
                (slot) => slot.arrivedContainer
            )
        )
        const hasPendingWork =
            (workStationEvent?.skuArea?.operationViews?.length || 0) > 0 ||
            (workStationEvent?.putWallArea?.putWallViews || []).some((wall) =>
                (wall.putWallSlots || []).some(
                    (slot) =>
                        slot.enable &&
                        slot.putWallSlotStatus !== PutWallSlotStatus.IDLE
                )
            )

        const isDefaultLayout = workLocationType === DevicePhysicalType.DEFAULT
        const containerStyle: React.CSSProperties = {
            height: "100%",
            display: "flex",
            flexDirection: isDefaultLayout ? "column" : "row",
            alignItems: "center",
            justifyContent: "center",
            width: "100%"
        }

        return (
            <div style={containerStyle}>
                {isRobotOrBufferType ? (
                    hasArrivedContainer ? (
                        <MaterialHandler />
                    ) : (
                        <EmptyContainer
                            workLocationCode={containerViews?.workLocationCode}
                            workLocationType={workLocationType}
                            hasPendingWork={hasPendingWork}
                        />
                    )
                ) : (
                    <EmptyImage />
                )}
            </div>
        )
    }
)

export default ContainerHandler
