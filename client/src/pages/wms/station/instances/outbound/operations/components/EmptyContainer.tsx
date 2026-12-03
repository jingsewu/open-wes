import React from "react"
import { useTranslation } from "react-i18next"

import style from "./index.module.scss"

interface EmptyContainerProps {
    /** configured work location code, e.g. JH01 */
    workLocationCode?: string
    /** ROBOT / BUFFER_SHELVING */
    workLocationType?: string
    /** true when orders are on the wall or picking tasks are waiting */
    hasPendingWork: boolean
}

/**
 * Friendly standby shown in the container area while no source container has
 * arrived. Without it the area is a blank white card, which reads as a broken UI.
 */
const EmptyContainer: React.FC<EmptyContainerProps> = (props) => {
    const { workLocationCode, workLocationType, hasPendingWork } = props
    const { t } = useTranslation()

    const title = hasPendingWork
        ? t("outbound.station.containerArea.waitContainer")
        : t("outbound.station.containerArea.noTask")
    const hint = hasPendingWork
        ? t("outbound.station.containerArea.waitContainerHint")
        : t("outbound.station.containerArea.noTaskHint")
    const typeLabel =
        workLocationType === "BUFFER_SHELVING"
            ? t("outbound.station.containerArea.bufferShelving")
            : workLocationType === "ROBOT"
                ? t("outbound.station.containerArea.robot")
                : undefined

    return (
        <div className={style["empty-container"]} data-testid="containerAreaEmpty">
            <div className={style["empty-container__art"]} aria-hidden="true">
                <svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect
                        x="18"
                        y="18"
                        width="124"
                        height="80"
                        rx="12"
                        stroke="currentColor"
                        strokeOpacity="0.3"
                        strokeWidth="1.8"
                    />
                    <path
                        d="M40 42h80l-8 46a6 6 0 0 1-6 5H54a6 6 0 0 1-6-5l-8-46Z"
                        stroke="currentColor"
                        strokeLinejoin="round"
                        strokeWidth="2.2"
                    />
                    <path
                        d="M36 42h88"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeWidth="2.2"
                    />
                    <path
                        d="M68 42v-8a12 12 0 0 1 24 0v8"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeWidth="2.2"
                    />
                    <path
                        d="M58 58h44M56 72h48M80 46v44"
                        stroke="currentColor"
                        strokeOpacity="0.4"
                        strokeWidth="1.4"
                    />
                    <rect
                        className={style["empty-container__target"]}
                        x="63"
                        y="55"
                        width="34"
                        height="17"
                        rx="4"
                        stroke="#f59e0b"
                        strokeDasharray="5 4"
                        strokeWidth="2"
                    />
                    <path
                        d="M28 108h104"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeOpacity="0.25"
                        strokeWidth="1.6"
                    />
                </svg>
            </div>

            <div className={style["empty-container__copy"]}>
                <div className={style["empty-container__title"]}>{title}</div>
                <div className={style["empty-container__hint"]}>{hint}</div>
                {workLocationCode && (
                    <div className={style["empty-container__meta"]}>
                        <span>{t("outbound.station.containerArea.workLocation")}</span>
                        <b>{workLocationCode}</b>
                        {typeLabel && <span>· {typeLabel}</span>}
                    </div>
                )}
            </div>
        </div>
    )
}

export default EmptyContainer
