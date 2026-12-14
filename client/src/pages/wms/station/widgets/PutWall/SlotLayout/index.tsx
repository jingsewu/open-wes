import React, { useMemo } from "react"

import SlotItem from "./SlotItem"
import type {
    PutWallSlotsItem,
    PutWallTagConfigDTO
} from "@/pages/wms/station/event-loop/types"

interface Props {
    putWallSlotView: PutWallSlotsItem[]
    width?: number
    rowReverse?: boolean
    putWallTagConfigDTO: PutWallTagConfigDTO
    onSlotClick?: (data: PutWallSlotsItem) => void
    targetSlotCodes?: string[]
    restrictToActionable?: boolean
}

const MAX_SLOT_LEVEL = 7

const SlotLayout: React.FC<Props> = (props) => {
    const {
        putWallSlotView = [],
        width = 1,
        rowReverse,
        putWallTagConfigDTO,
        onSlotClick,
        targetSlotCodes,
        restrictToActionable
    } = props

    // 把数据转化成二维数组并进行排序，再flex布局生成播种墙视图
    const matrixList = useMemo(() => {
        return (
            Array.from({ length: MAX_SLOT_LEVEL }) as PutWallSlotsItem[][]
        )
            .reduce((prev, curr, index) => {
                const row = Array.from(putWallSlotView).filter(
                    (item) => item.locLevel === index + 1
                )
                if (row.length) {
                    prev.push(row.sort((a, b) => a.locBay - b.locBay))
                }
                return prev
            }, [] as PutWallSlotsItem[][])
            .sort((a, b) => b[0].locLevel - a[0].locLevel)
    }, [putWallSlotView])

    return (
        <div className="picking-slot-grid" style={{ flex: width }}>
            {matrixList.map((row) => {
                return (
                    <div
                        className={`picking-slot-grid__row ${
                            rowReverse
                                ? "picking-slot-grid__row--reverse"
                                : ""
                        }`}
                        key={row[0].locLevel}
                    >
                        {row.map((item) => (
                            <SlotItem
                                key={item.putWallSlotCode}
                                data={item}
                                putWallTagConfigDTO={putWallTagConfigDTO}
                                onSlotClick={onSlotClick}
                                isTarget={targetSlotCodes?.includes(
                                    item.putWallSlotCode
                                )}
                                restrictToActionable={restrictToActionable}
                            />
                        ))}
                    </div>
                )
            })}
        </div>
    )
}

export default SlotLayout
