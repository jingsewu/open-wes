import React from "react"
import {useTranslation} from "react-i18next"
import type { ContainerSlotSpecsItem } from "@/pages/wms/station/event-loop/types"

const MONO_FONT = "SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace"

const Shelf = ({
    item,
    activeSlotCodes,
    disabledSlotCodes,
    recommendSlotCodes,
    onActionDispatch,
    type
}: any) => {
    const {t} = useTranslation()
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "stretch",
                gap: "var(--shelf-gap, 8px)",
                width: "100%",
                minHeight: 0
            }}
        >
            {item &&
                item.map((cell: ContainerSlotSpecsItem) => {
                    const isActiveSlot = activeSlotCodes?.includes(
                        cell.containerSlotSpecCode
                    )
                    const isDisabledSlot = disabledSlotCodes?.includes(
                        cell.containerSlotSpecCode
                    )
                    const isRecommendSlot = recommendSlotCodes?.includes(
                        cell.containerSlotSpecCode
                    )

                    // The picking station themes these cells through CSS
                    // variables; other stations keep the original inline values.
                    const background = isActiveSlot
                        ? "var(--shelf-active-bg, linear-gradient(135deg, #1890ff 0%, #096dd9 100%))"
                        : isRecommendSlot
                        ? "var(--shelf-recommend-bg, #fffbeb)"
                        : isDisabledSlot
                        ? "transparent"
                        : "var(--shelf-cell-bg, #f8fafc)"
                    const border = isActiveSlot
                        ? "1px solid var(--shelf-active-border, #096dd9)"
                        : isRecommendSlot
                        ? "1px solid var(--shelf-recommend-border, #f59e0b)"
                        : isDisabledSlot
                        ? "1px dashed var(--shelf-disabled-border, #cbd5e1)"
                        : "1px solid var(--shelf-cell-border, #e2e8f0)"
                    const color = isActiveSlot
                        ? "var(--shelf-active-color, #ffffff)"
                        : isRecommendSlot
                        ? "var(--shelf-recommend-color, #b45309)"
                        : isDisabledSlot
                        ? "var(--shelf-disabled-color, #94a3b8)"
                        : "var(--shelf-cell-color, #475569)"

                    return (
                        <div
                            key={cell.containerSlotSpecCode}
                            title={cell.containerSlotSpecCode}
                            style={{
                                position: "relative",
                                display: "flex",
                                flex: 1,
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                minWidth: 0,
                                padding: "var(--shelf-cell-padding, 8px)",
                                color,
                                cursor: isDisabledSlot
                                    ? "not-allowed"
                                    : onActionDispatch
                                    ? "pointer"
                                    : "default",
                                background,
                                border,
                                borderRadius:
                                    "var(--shelf-cell-radius, 10px)",
                                boxShadow: isActiveSlot
                                    ? "var(--shelf-active-shadow, 0 0 0 4px rgba(24,144,255,.18))"
                                    : "inset 0 1px 0 rgba(255,255,255,.6)",
                                transition:
                                    "background-color .15s ease, border-color .15s ease, box-shadow .15s ease"
                            }}
                            onClick={(e) =>
                                !isDisabledSlot &&
                                onActionDispatch &&
                                onActionDispatch(cell)
                            }
                            data-testid={cell.containerSlotSpecCode}
                            data-activeName={isActiveSlot ? "activeSlot" : ""}
                        >
                            <span
                                style={{
                                    maxWidth: "100%",
                                    overflow: "hidden",
                                    fontFamily:
                                        "var(--shelf-code-font, " +
                                        MONO_FONT +
                                        ")",
                                    fontSize: isActiveSlot
                                        ? "var(--shelf-active-font-size, 15px)"
                                        : "var(--shelf-font-size, 13px)",
                                    fontWeight: isActiveSlot ? 700 : 500,
                                    lineHeight: 1.1,
                                    letterSpacing: "0.02em",
                                    textAlign: "center",
                                    whiteSpace: "nowrap",
                                    textOverflow: "ellipsis"
                                }}
                            >
                                {type === "CONTAINER"
                                    ? cell.containerSlotSpecCode
                                    : cell.level + cell.locBay}
                            </span>
                            {isActiveSlot && (
                                <span
                                    style={{
                                        marginTop:
                                            "var(--shelf-active-label-gap, 4px)",
                                        fontSize:
                                            "var(--shelf-active-label-size, 11px)",
                                        fontWeight: 600,
                                        lineHeight: 1,
                                        letterSpacing: "0.04em",
                                        whiteSpace: "nowrap",
                                        color: "var(--shelf-active-label, rgba(255,255,255,.82))"
                                    }}
                                >
                                    {t(
                                        "outbound.station.containerArea.statusPicking"
                                    )}
                                </span>
                            )}
                        </div>
                    )
                })}
        </div>
    )
}

export default Shelf
