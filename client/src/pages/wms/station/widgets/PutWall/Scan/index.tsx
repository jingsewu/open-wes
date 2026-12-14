import React, { forwardRef, useState } from "react"
import { Input } from "antd"
import { useTranslation } from "react-i18next"

import { CustomActionType } from "@/pages/wms/station/instances/outbound/customActionType"
import { useWorkStation } from "@/pages/wms/station/state"

const Scan = (props: any, ref: any) => {
    const { onActionDispatch } = useWorkStation()
    const { t } = useTranslation()

    const [scanValue, setScanValue] = useState("")

    const handlePressEnter = async (e: any) => {
        await onActionDispatch({
            eventCode: CustomActionType.INPUT,
            data: e.target.value
        })
        setScanValue("")
    }

    return (
        <Input
            // `opacity-0` is kept for e2e-tests, which locate this input by it.
            className="picking-wall__scan-input absolute inset-0 opacity-0"
            value={scanValue}
            autoComplete="off"
            placeholder={t(
                "outbound.station.picking.scanSlotPlaceholder"
            )}
            onChange={(e) => setScanValue(e.target.value)}
            ref={ref}
            onPressEnter={handlePressEnter}
        />
    )
}

export default forwardRef(Scan)
