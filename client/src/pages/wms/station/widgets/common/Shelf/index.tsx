import ShelfModel from "./ShelfModel"
import React from "react"
import { useTranslation } from "react-i18next"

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
    const { t } = useTranslation()
    const isPicking = activeSlotCodes.length > 0

    return (
        <div className="picking-container">
            <div className="picking-container__head">
                <div className="picking-container__identity">
                    <span className="picking-container__label">
                        {t("outbound.station.picking.sourceContainer")}
                    </span>
                    <span
                        data-testid="arrivedContainerCode"
                        className="picking-container__code"
                    >
                        {containerCode}
                    </span>
                    {arrivedContainer?.face && (
                        <span className="picking-container__face">
                            {arrivedContainer.face}
                        </span>
                    )}
                </div>
                <span
                    className={`picking-container__state ${
                        isPicking
                            ? "picking-container__state--picking"
                            : ""
                    }`}
                >
                    <i aria-hidden="true" />
                    {isPicking
                        ? t("outbound.station.containerArea.statusPicking")
                        : t(
                              "outbound.station.containerArea.statusReady"
                          )}
                </span>
            </div>

            <div className="picking-container__rack">
                <ShelfModel
                    containerSlotSpecs={containerSpec?.containerSlotSpecs}
                    activeSlotCodes={activeSlotCodes}
                    disabledSlotCodes={disabledSlotCodes}
                    recommendSlotCodes={recommendSlotCodes}
                    showAllSlots={showAllSlots}
                    onActionDispatch={onActionDispatch}
                />
            </div>
        </div>
    )
}

export default MaterialRack
