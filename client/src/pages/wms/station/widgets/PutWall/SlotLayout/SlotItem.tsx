import React from "react"
import { useTranslation } from "react-i18next"

import type {
    PutWallSlotsItem,
    PutWallTagConfigDTO
} from "@/pages/wms/station/event-loop/types"

interface Props {
    data: PutWallSlotsItem
    putWallTagConfigDTO: PutWallTagConfigDTO
    onSlotClick?: (data: PutWallSlotsItem) => void
    isTarget?: boolean
    /** True for the station's default handler, which only acts on DISPATCH / WAITING_SEAL. */
    restrictToActionable?: boolean
}

const STATUS_BY_RAW: Record<string, string> = {
    IDLE: "idle",
    WAITING_BINDING: "waitingBinding",
    BOUND: "bound",
    DISPATCH: "dispatch",
    WAITING_SEAL: "waitingSeal",
    OPTIONAL: "optional",
    SELECTED: "selected",
    DISABLE: "disabled"
}

enum SlotColor {
    RED = "#f87171",
    BLUE = "#60a5fa",
    GREEN = "#34d399",
    GRAY = "#d1d5db"
}

const STATUS_LABEL_KEYS: Record<string, string> = {
    idle: "outbound.station.putWall.status.idle",
    waitingBinding: "outbound.station.putWall.status.waitingBinding",
    bound: "outbound.station.putWall.status.bound",
    dispatch: "outbound.station.putWall.status.dispatch",
    waitingSeal: "outbound.station.putWall.status.waitingSeal",
    disabled: "outbound.station.putWall.status.disabled",
    optional: "outbound.station.putWall.status.optional",
    selected: "outbound.station.putWall.status.selected"
}

/** Relative luminance -> ink or white, so bright config colours stay legible. */
const contrastTextColor = (hex: string): string => {
    const normalised = hex.replace("#", "")
    const full =
        normalised.length === 3
            ? normalised
                  .split("")
                  .map((char) => char + char)
                  .join("")
            : normalised
    const value = Number.parseInt(full, 16)
    if (Number.isNaN(value)) return "#f5f8fa"

    const channels = [16, 8, 0].map((shift) => {
        const channel = (value >> shift) & 0xff
        const srgb = channel / 255
        return srgb <= 0.03928
            ? srgb / 12.92
            : ((srgb + 0.055) / 1.055) ** 2.4
    })
    const luminance =
        0.2126 * channels[0] +
        0.7152 * channels[1] +
        0.0722 * channels[2]

    return luminance > 0.18 ? "#16222c" : "#f5f8fa"
}

const SlotItem: React.FC<Props> = (props) => {
    const {
        data,
        putWallTagConfigDTO,
        onSlotClick,
        isTarget,
        restrictToActionable
    } = props
    const { t } = useTranslation()

    const toBePickedQty = data.putWallSlotDesc?.find(
        (item) => item.fieldName === "tobeOperatedQty"
    )?.fieldValue

    // 禁用转成状态
    const status = data.enable
        ? STATUS_BY_RAW[data.putWallSlotStatus] || "idle"
        : "disabled"

    const statusConfig = putWallTagConfigDTO[status]
    const configColor = statusConfig
        ? SlotColor[statusConfig.color as keyof typeof SlotColor]
        : undefined
    // A station config may omit colours for some states (the seed does for
    // BOUND). Keep those slots legible instead of letting them vanish into the
    // dark bezel, while still honouring every configured colour exactly.
    const isUnstyled =
        !configColor && status !== "idle" && status !== "disabled"

    // The station's default handler only acts on DISPATCH / WAITING_SEAL, so
    // other states must not look clickable. Custom handlers (split / unbind)
    // decide their own selectable states.
    const canClick =
        status !== "disabled" &&
        (!restrictToActionable ||
            status === "dispatch" ||
            status === "waitingSeal")
    const statusLabel =
        status && status !== "idle" && status !== "disabled"
            ? t(STATUS_LABEL_KEYS[status] || STATUS_LABEL_KEYS.idle)
            : ""
    const showQty =
        status === "dispatch" &&
        toBePickedQty !== undefined &&
        toBePickedQty !== null &&
        toBePickedQty !== ""

    const activate = () => {
        if (!canClick) return
        onSlotClick?.(data)
    }

    return (
        <div
            className={`picking-slot picking-slot--${status} ${
                canClick ? "picking-slot--clickable" : ""
            } ${isUnstyled ? "picking-slot--unstyled" : ""} ${
                isTarget ? "picking-slot--target" : ""
            } ${statusConfig?.mode === "FLASH" ? "seeding-flash" : ""}`}
            style={{
                backgroundColor: configColor,
                color: configColor
                    ? contrastTextColor(configColor)
                    : undefined,
                cursor: canClick
                    ? "pointer"
                    : status === "disabled"
                      ? "not-allowed"
                      : "default"
            }}
            data-testid={status}
            role={canClick ? "button" : undefined}
            tabIndex={canClick ? 0 : -1}
            aria-disabled={status === "disabled" ? true : undefined}
            onClick={activate}
            onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    activate()
                }
            }}
        >
            <div className="picking-slot__top">
                <span className="picking-slot__code">
                    {data.putWallSlotCode}
                </span>
                {statusLabel && (
                    <span className="picking-slot__state">
                        {statusLabel}
                    </span>
                )}
            </div>
            <div className="picking-slot__numeric">
                {data.transferContainerCode && (
                    <span className="picking-slot__tote">
                        {data.transferContainerCode}
                    </span>
                )}
                {showQty && (
                    <span className="picking-slot__qty">{toBePickedQty}</span>
                )}
            </div>
        </div>
    )
}

export default SlotItem
