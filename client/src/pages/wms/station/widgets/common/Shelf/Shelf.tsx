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
                gap: 8,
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

                    const background = isActiveSlot
                        ? "linear-gradient(135deg, #1890ff 0%, #096dd9 100%)"
                        : isRecommendSlot
                        ? "#fffbeb"
                        : isDisabledSlot
                        ? "transparent"
                        : "#f8fafc"
                    const border = isActiveSlot
                        ? "1px solid #096dd9"
                        : isRecommendSlot
                        ? "1px solid #f59e0b"
                        : isDisabledSlot
                        ? "1px dashed #cbd5e1"
                        : "1px solid #e2e8f0"
                    const color = isActiveSlot
                        ? "#ffffff"
                        : isRecommendSlot
                        ? "#b45309"
                        : isDisabledSlot
                        ? "#94a3b8"
                        : "#475569"

                    return (
                        <div
                            key={cell.containerSlotSpecCode}
                            style={{
                                position: "relative",
                                display: "flex",
                                flex: 1,
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                minWidth: 0,
                                padding: 8,
                                color,
                                cursor: isDisabledSlot
                                    ? "not-allowed"
                                    : onActionDispatch
                                    ? "pointer"
                                    : "default",
                                background,
                                border,
                                borderRadius: 10,
                                boxShadow: isActiveSlot
                                    ? "0 0 0 4px rgba(24,144,255,.18)"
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
                                    fontFamily: MONO_FONT,
                                    fontSize: isActiveSlot ? 15 : 13,
                                    fontWeight: isActiveSlot ? 700 : 500,
                                    letterSpacing: "0.02em",
                                    textAlign: "center",
                                    wordBreak: "break-all"
                                }}
                            >
                                {type === "CONTAINER"
                                    ? cell.containerSlotSpecCode
                                    : cell.level + cell.locBay}
                            </span>
                            {isActiveSlot && (
                                <span
                                    style={{
                                        marginTop: 4,
                                        fontSize: 11,
                                        fontWeight: 600,
                                        letterSpacing: "0.06em",
                                        color: "rgba(255,255,255,.82)"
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
