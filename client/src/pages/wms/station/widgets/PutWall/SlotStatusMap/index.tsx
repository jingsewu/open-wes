import React from "react"

import type { PutWallTagConfigDTO } from "@/pages/wms/station/event-loop/types"

enum SlotColor {
    RED = "#f87171",
    BLUE = "#60a5fa",
    GREEN = "#34d399",
    GRAY = "#d1d5db"
}

const SlotStatusMap = (props: {
    putWallTagConfigDTO: PutWallTagConfigDTO
    putWallStatusTextMap: any
}) => {
    const { putWallTagConfigDTO, putWallStatusTextMap } = props

    // A state the station config does not colour (e.g. sealed/dispatched in
    // the default seed) would render as a hollow dot; skip those entries.
    const entries = Object.entries(putWallStatusTextMap).filter(([key]) => {
        const colorName = putWallTagConfigDTO[key]?.color
        return Boolean(
            colorName && SlotColor[colorName as keyof typeof SlotColor]
        )
    })

    return (
        <div className="picking-legend">
            {entries.map(([key, value]) => {
                const color =
                    SlotColor[
                        putWallTagConfigDTO[key]
                            ?.color as keyof typeof SlotColor
                    ]

                return (
                    <div className="picking-legend__item" key={key}>
                        <span
                            className={`picking-legend__dot ${
                                putWallTagConfigDTO[key]?.mode === "FLASH"
                                    ? "seeding-flash"
                                    : ""
                            }`}
                            style={{
                                backgroundColor: color,
                                borderColor: color || undefined
                            }}
                            aria-hidden="true"
                        />
                        {value}
                    </div>
                )
            })}
        </div>
    )
}

export default SlotStatusMap
