import { ScanOutlined } from "@ant-design/icons"
import type { InputRef } from "antd"
import React, { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import SlotLayout from "./SlotLayout"
import WallIcon from "./WallIcon"
import SlotStatusMap from "./SlotStatusMap"
import Scan from "./Scan"
import type { PutWallProps } from "./types"
import {
    PutWallDisplayStyle,
    DisplayOrder,
    PutWallSlotsItem,
    PutWallSlotStatus,
    ChooseArea
} from "@/pages/wms/station/event-loop/types"
import { observer, useWorkStation } from "@/pages/wms/station/state"

const PutWall = observer((props: PutWallProps) => {
    const inputRef = useRef<InputRef>(null)
    const { t } = useTranslation()
    const { onActionDispatch, workStationEvent, chooseArea } = useWorkStation()

    // 解构 props
    const {
        onSlotClick: propOnSlotClick,
        putWallDisplayStyle: propPutWallDisplayStyle,
        putWallViews: propPutWallViews,
        putWallTagConfigDTO: propPutWallTagConfigDTO,
        putWallStatusTextMap: propPutWallStatusTextMap,
        isActive: propIsActive,
        targets,
        targetSlotCodes = []
    } = props

    // 优先使用 props 中的数据，如果没有则从 WorkStationStore 获取
    const putWallViews =
        propPutWallViews || workStationEvent?.putWallArea?.putWallViews || []
    const putWallTagConfigDTO =
        propPutWallTagConfigDTO ||
        workStationEvent?.putWallArea?.putWallTagConfigDTO ||
        {}
    const putWallDisplayStyle =
        propPutWallDisplayStyle ||
        workStationEvent?.putWallArea?.putWallDisplayStyle
    // 当服务器未设置 putWallDisplayStyle 时，默认采用合并显示模式，
    // 否则 PutWall/index.tsx 中的渲染守卫 `putWallDisplayStyle === PutWallDisplayStyle.merge || item.active`
    // 会在两个条件都失败时导致 SlotLayout 永远不渲染。
    const effectiveDisplayStyle =
        putWallDisplayStyle || PutWallDisplayStyle.merge
    const isActive =
        propIsActive !== undefined
            ? propIsActive
            : chooseArea === ChooseArea.putWallArea

    // 处理槽位点击函数 - 优先使用传入的 prop
    const onSlotClick =
        propOnSlotClick ||
        (async (item: PutWallSlotsItem) => {
            if (
                ![
                    PutWallSlotStatus.WAITING_SEAL,
                    PutWallSlotStatus.DISPATCH
                ].includes(item.putWallSlotStatus as PutWallSlotStatus)
            ) {
                return
            }

            await onActionDispatch({
                eventCode: "TAP_PUT_WALL_SLOT",
                data: {
                    putWallSlotCode: item.putWallSlotCode
                }
            })
        })

    // 播种墙状态文本映射 - 优先使用传入的 prop
    const putWallStatusTextMap = propPutWallStatusTextMap || {
        waitingBinding: t(
            "outbound.station.putWall.status.waitingBinding"
        ),
        waitingSeal: t("outbound.station.putWall.status.waitingSeal"),
        dispatch: t("outbound.station.putWall.status.dispatch"),
        sealed: t("outbound.station.putWall.status.sealed"),
        dispatched: t("outbound.station.putWall.status.dispatched")
    }

    useEffect(() => {
        if (isActive) {
            inputRef.current?.focus()
        }
    }, [isActive])

    const handleInputFocus = () => {
        inputRef.current?.focus()
    }

    const hasSlots = putWallViews.some(
        (wall) => Array.from(wall.putWallSlots || []).length > 0
    )

    const hasWallLocation = putWallViews.length > 1
    const wallLocationLabel = (location?: "LEFT" | "RIGHT") => {
        if (!hasWallLocation || !location) return null
        return location === "LEFT"
            ? t("outbound.station.picking.wallLeft")
            : t("outbound.station.picking.wallRight")
    }

    return (
        <div className="picking-wall__inner" onClick={handleInputFocus}>
            <div className="picking-wall__head">
                <div className="picking-wall__heading">
                    <span className="picking-wall__label">
                        {t("outbound.station.picking.putWall")}
                    </span>
                    <WallIcon
                        putWallDisplayStyle={putWallDisplayStyle}
                        putWallViews={putWallViews}
                    />
                </div>
                <SlotStatusMap
                    putWallTagConfigDTO={putWallTagConfigDTO}
                    putWallStatusTextMap={putWallStatusTextMap}
                />
            </div>

            {targets !== undefined && (
                <div className="picking-wall__targets">
                    <span className="picking-wall__targets-label">
                        {t("outbound.station.picking.targets")}
                    </span>
                    {targets.length > 0 ? (
                        <div className="picking-wall__target-list">
                            {targets.map((target) => (
                                <div
                                    key={target.key}
                                    className={`picking-target ${
                                        target.matched
                                            ? ""
                                            : "picking-target--unbound"
                                    }`}
                                    data-testid="pickingTarget"
                                >
                                    {wallLocationLabel(
                                        target.wallLocation
                                    ) && (
                                        <span className="picking-target__wall">
                                            {wallLocationLabel(
                                                target.wallLocation
                                            )}
                                        </span>
                                    )}
                                    <span className="picking-target__slot">
                                        {target.slotCode ||
                                            target.transferContainerCode}
                                    </span>
                                    <span className="picking-target__qty">
                                        {target.qty}
                                        <small>
                                            {t(
                                                "outbound.station.picking.pieces"
                                            )}
                                        </small>
                                    </span>
                                    {!target.matched && (
                                        <span className="picking-target__flag">
                                            {t(
                                                "outbound.station.picking.unbound"
                                            )}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <span className="picking-wall__targets-idle">
                            {t("outbound.station.picking.noTargets")}
                        </span>
                    )}
                </div>
            )}

            <div className="picking-wall__grid">
                {hasSlots ? (
                    putWallViews.map((item, index) => {
                        return effectiveDisplayStyle ===
                            PutWallDisplayStyle.merge || item.active ? (
                            <SlotLayout
                                key={item.location || index}
                                putWallSlotView={item.putWallSlots}
                                rowReverse={
                                    item.displayOrder ===
                                    DisplayOrder.RIGHT_TO_LEFT
                                }
                                putWallTagConfigDTO={putWallTagConfigDTO}
                                onSlotClick={onSlotClick}
                                width={item.containerSpec?.width}
                                targetSlotCodes={targetSlotCodes}
                                restrictToActionable={!propOnSlotClick}
                            />
                        ) : null
                    })
                ) : (
                    <div className="picking-wall__empty">
                        {t("outbound.station.picking.wallEmpty")}
                    </div>
                )}
            </div>

            <div className="picking-wall__scan">
                <div className="picking-wall__scan-field">
                    <Scan ref={inputRef} />
                    <span className="picking-wall__scan-placeholder">
                        {t(
                            "outbound.station.picking.scanSlotPlaceholder"
                        )}
                    </span>
                    <ScanOutlined
                        className="picking-wall__scan-icon"
                        aria-hidden="true"
                    />
                </div>
            </div>
        </div>
    )
})

export default PutWall
