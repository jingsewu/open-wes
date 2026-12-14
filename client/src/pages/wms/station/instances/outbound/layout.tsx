/**
 * 出库工作站布局 —— “拣选灯板”
 *
 * 左侧是取货位（源容器 + 商品 + 扫描），右侧是目标板（播种墙）。
 * 扫描一个 SKU 可能对应多个格口，因此播种墙头部会列出完整分播目标。
 */
import React, { useMemo } from "react"
import { useTranslation } from "react-i18next"

import { ChooseArea } from "@/pages/wms/station/event-loop/types"
import type { WorkStationView } from "@/pages/wms/station/event-loop/types"

import ComponentWrapper from "../../component-wrapper"
import { OPERATION_MAP } from "./config"
import { observer, useWorkStation } from "../../state"
import { useOutboundLayout } from "./hooks"
import { summarizePickingTargets } from "./utils/pickingTargets"
import { derivePickingWorkflow } from "./utils/pickingWorkflow"
import "./index.module.scss"

export interface OutBoundLayoutProps {
    workStationEvent?: WorkStationView
}

const STEPS = [
    {
        key: "bind",
        labelKey: "outbound.station.step.bindingContainer"
    },
    {
        key: "pick",
        labelKey: "outbound.station.step.picking"
    },
    {
        key: "dispatch",
        labelKey: "outbound.station.step.dispatch"
    }
] as const

const OutBoundLayout = observer((props: OutBoundLayoutProps) => {
    const { t } = useTranslation()
    const { workStationEvent: storeEvent } = useWorkStation()
    const workStationEvent = props.workStationEvent ?? storeEvent

    const { changeAreaHandler } = useOutboundLayout()

    const { targets, totalQty } = useMemo(
        () => summarizePickingTargets(workStationEvent),
        [workStationEvent]
    )

    const workflow = useMemo(
        () => derivePickingWorkflow(workStationEvent),
        [workStationEvent]
    )

    // The active panel follows the workflow stage derived from the wall/task
    // state, not the server's focus selection (which can be stale and treats
    // PUT_WALL_AREA as binding, dispatching, or simply a leftover click).
    const effectiveArea = useMemo(() => {
        switch (workflow.stage) {
            case "bind":
            case "dispatch":
            case "seal":
                return ChooseArea.putWallArea
            case "pick":
                return workflow.hasArrivedContainer
                    ? ChooseArea.skuArea
                    : ChooseArea.workLocationArea
            default:
                return ChooseArea.workLocationArea
        }
    }, [workflow.stage, workflow.hasArrivedContainer])

    const containerAreaIsActive =
        effectiveArea === ChooseArea.workLocationArea
    const skuAreaIsActive = effectiveArea === ChooseArea.skuArea
    const putWallAreaIsActive = effectiveArea === ChooseArea.putWallArea

    const activeStepIndex = workflow.activeStepIndex

    const instruction = useMemo(() => {
        if (workflow.stage === "bind") {
            if (workflow.waitingBindingSlotCodes.length === 1) {
                return t(
                    "outbound.station.picking.instructionBindSingle",
                    { slot: workflow.waitingBindingSlotCodes[0] }
                )
            }
            return t(
                "outbound.station.picking.instructionBindMulti",
                { slotCount: workflow.waitingBindingSlotCodes.length }
            )
        }

        if (workflow.stage === "pick") {
            if (!workflow.hasArrivedContainer) {
                return t("outbound.station.containerArea.waitContainer")
            }
            return t("outbound.station.picking.instructionScan")
        }

        if (workflow.stage === "dispatch") {
            if (targets.length > 1) {
                return t(
                    "outbound.station.picking.instructionDispatchMulti",
                    { qty: totalQty, slotCount: targets.length }
                )
            }
            if (targets.length === 1) {
                return t(
                    "outbound.station.picking.instructionDispatchSingle",
                    {
                        qty: totalQty,
                        slot:
                            targets[0].slotCode ||
                            targets[0].transferContainerCode
                    }
                )
            }
            return t("outbound.station.picking.instructionDispatchIdle")
        }

        if (workflow.stage === "seal") {
            if (workflow.waitingSealSlotCodes.length === 1) {
                return t(
                    "outbound.station.picking.instructionSealSingle",
                    { slot: workflow.waitingSealSlotCodes[0] }
                )
            }
            return t(
                "outbound.station.picking.instructionSealMulti",
                { slotCount: workflow.waitingSealSlotCodes.length }
            )
        }

        return t("outbound.station.containerArea.noTask")
    }, [t, targets, totalQty, workflow])

    return (
        <div className="picking-station">
            <div className="picking-rail">
                <ol
                    className="picking-steps"
                    aria-label={t("outbound.station.picking.stepLabel")}
                >
                    {STEPS.map((step, index) => {
                        const state =
                            index === activeStepIndex
                                ? "active"
                                : index < activeStepIndex
                                  ? "done"
                                  : "todo"

                        return (
                            <li
                                key={step.key}
                                className={`picking-step picking-step--${state}`}
                            >
                                {index > 0 && (
                                    <span
                                        className={`picking-step__link ${
                                            index <= activeStepIndex
                                                ? "picking-step__link--done"
                                                : ""
                                        }`}
                                        aria-hidden="true"
                                    />
                                )}
                                <span
                                    className="picking-step__mark"
                                    aria-hidden="true"
                                />
                                <span>{t(step.labelKey)}</span>
                            </li>
                        )
                    })}
                </ol>
                <div
                    className="picking-instruction"
                    role="status"
                    aria-live="polite"
                >
                    <span className="picking-instruction__text">
                        {instruction}
                    </span>
                </div>
            </div>

            <div className="picking-bench">
                <div className="picking-source">
                    <div
                        className={`picking-source__container picking-panel ${
                            containerAreaIsActive
                                ? "picking-panel--active"
                                : ""
                        }`}
                    >
                        <ComponentWrapper
                            type={ChooseArea.workLocationArea}
                            Component={
                                OPERATION_MAP[ChooseArea.workLocationArea]
                            }
                            withWrapper={false}
                            isActive={containerAreaIsActive}
                        />
                    </div>

                    <div
                        className={`picking-source__sku picking-panel ${
                            skuAreaIsActive ? "picking-panel--active" : ""
                        }`}
                        onClick={() => {
                            if (!skuAreaIsActive) {
                                changeAreaHandler(ChooseArea.skuArea)
                            }
                        }}
                    >
                        <ComponentWrapper
                            type={ChooseArea.skuArea}
                            Component={OPERATION_MAP[ChooseArea.skuArea]}
                            withWrapper={false}
                            isActive={skuAreaIsActive}
                        />
                    </div>
                </div>

                <div
                    className={`picking-wall picking-panel ${
                        putWallAreaIsActive ? "picking-panel--active" : ""
                    }`}
                    onClick={() => {
                        if (!putWallAreaIsActive) {
                            changeAreaHandler(ChooseArea.putWallArea)
                        }
                    }}
                >
                    <ComponentWrapper
                        type={ChooseArea.putWallArea}
                        Component={OPERATION_MAP[ChooseArea.putWallArea]}
                        withWrapper={false}
                        isActive={putWallAreaIsActive}
                    />
                </div>
            </div>

            <ComponentWrapper
                type={ChooseArea.tips}
                Component={OPERATION_MAP[ChooseArea.tips]}
                withWrapper={false}
            />
        </div>
    )
})

export default OutBoundLayout
