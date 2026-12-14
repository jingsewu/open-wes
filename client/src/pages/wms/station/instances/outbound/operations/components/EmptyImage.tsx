import React from "react"
import { useTranslation } from "react-i18next"

import EmptyImg from "@/icon/default_empty_image.png"

import ScanContainer from "./ScanContainer"
import { WorkLocationViews } from "@/pages/wms/station/event-loop/types"
import { useWorkStation } from "@/pages/wms/station/state"

// 定义 EmptyImage 组件的 props 类型
interface EmptyImageProps {
    /** 扫码完成事件 */
    onChange?: (param: string | undefined) => void
    /** 点击扫码框展示input事件 */
    handleShowInput?: () => void
}

const EmptyImage: React.FC<EmptyImageProps> = ({
    onChange,
    handleShowInput
}) => {
    const { t } = useTranslation()
    const { workStationEvent } = useWorkStation()

    const workLocationArea = workStationEvent?.workLocationArea
    const workLocationViews = workLocationArea?.workLocationViews || []

    // 检查是否包含传送带工作站
    const isIncludeConveyorStation = React.useMemo(() => {
        if (workLocationViews.length <= 1) return false

        const enabledView = Array.from(workLocationViews).find(
            (item: WorkLocationViews) => item.enable
        )
        const locationType = enabledView?.workLocationType as
            | string
            | undefined
        return locationType?.includes("CONVEYOR") ?? false
    }, [workLocationViews])

    return (
        <div className="picking-empty">
            <img
                className="picking-empty__art"
                src={EmptyImg}
                alt=""
                aria-hidden="true"
            />
            <p className="picking-empty__text">
                {t("outbound.station.containerArea.waitContainer")}
            </p>
            {isIncludeConveyorStation && (
                <ScanContainer
                    handleShowInput={handleShowInput}
                    onChange={onChange}
                    isDefaultPage={true}
                />
            )}
        </div>
    )
}

export default EmptyImage
