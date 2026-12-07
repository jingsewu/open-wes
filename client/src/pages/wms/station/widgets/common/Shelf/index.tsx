import ShelfModel from "./ShelfModel"
import React from "react"
import {useTranslation} from "react-i18next"

export interface MaterialProps {
    onActionDispatch?: (value: any) => void
    arrivedContainer?: SubContainerInterface
    /** overrides arrivedContainer.activeSlotCodes when the server keeps them on the slot */
    activeSlotCodes?: string[]
    allowContainer?: boolean
    showSlotCode?: boolean
    showAllSlots?: boolean
}

interface SubContainerInterface {
    containerSlotSpecCode?: string
    face?: string
    level?: number
    bay?: number
    containerCode: string
    activeSlotCodes?: string[]
    containerSpec: ContainerSpec
    disabledSlotCodes?: string[]
    recommendSlotCodes?: string[]
}

interface ContainerSpec {
    containerSlotSpecs: SubContainerListFace[]
}

interface SubContainerListFace {
    bay: string
    level: string
    containerSlotSpecCode: string
    locLevel: number
    locBay: number
}

const faceBadgeStyle: React.CSSProperties = {
    padding: "2px 6px",
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.04em",
    color: "#475569",
    background: "#f1f5f9",
    borderRadius: 6
}

const MaterialRack = (props: MaterialProps) => {
    const {
        arrivedContainer,
        activeSlotCodes: slotActiveSlotCodes,
        showAllSlots,
        onActionDispatch
    } = props
    const {
        activeSlotCodes: containerActiveSlotCodes = [],
        containerCode,
        containerSpec,
        disabledSlotCodes = [],
        recommendSlotCodes = []
    } = arrivedContainer || {}
    const activeSlotCodes = slotActiveSlotCodes ?? containerActiveSlotCodes
    const {t} = useTranslation()
    const isPicking = activeSlotCodes.length > 0

    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                height: "100%",
                minHeight: 0
            }}
        >
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    marginBottom: 14,
                    padding: "0 2px"
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: 8,
                        minWidth: 0
                    }}
                >
                    <span
                        data-testid="arrivedContainerCode"
                        style={{
                            overflow: "hidden",
                            fontSize: 18,
                            fontWeight: 700,
                            color: "#0f172a",
                            letterSpacing: "0.01em",
                            whiteSpace: "nowrap",
                            textOverflow: "ellipsis"
                        }}
                    >
                        {containerCode}
                    </span>
                    {arrivedContainer?.face && (
                        <span style={faceBadgeStyle}>{arrivedContainer.face}</span>
                    )}
                </div>
                <span
                    style={{
                        display: "inline-flex",
                        flexShrink: 0,
                        gap: 6,
                        alignItems: "center",
                        fontSize: 12,
                        fontWeight: 600,
                        color: isPicking ? "#1890ff" : "#64748b"
                    }}
                >
                    <span
                        style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: isPicking ? "#1890ff" : "#94a3b8",
                            boxShadow: isPicking
                                ? "0 0 0 3px rgba(24,144,255,.16)"
                                : "none"
                        }}
                    />
                    {isPicking
                        ? t("outbound.station.containerArea.statusPicking")
                        : t("outbound.station.containerArea.statusReady")}
                </span>
            </div>

            <ShelfModel
                containerSlotSpecs={containerSpec?.containerSlotSpecs}
                activeSlotCodes={activeSlotCodes}
                disabledSlotCodes={disabledSlotCodes}
                recommendSlotCodes={recommendSlotCodes}
                showAllSlots={showAllSlots}
                onActionDispatch={onActionDispatch}
            />
        </div>
    )
}

export default MaterialRack
