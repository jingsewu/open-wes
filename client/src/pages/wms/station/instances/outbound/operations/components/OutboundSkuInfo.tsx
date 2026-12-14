import type { InputRef } from "antd"
import { Input } from "antd"
import { debounce } from "lodash"
import React, { useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { ProcessStatusEnum } from "@/pages/wms/station/event-loop/types"
import { DEBOUNCE_TIME } from "@/pages/wms/station/constants/constant"
import {
    observer,
    useBarcodeScanner,
    useWorkStation
} from "@/pages/wms/station/state"

interface OutboundSkuInfoProps {
    isActive?: boolean
}

const isProcessing = (status?: ProcessStatusEnum | string): boolean =>
    status === undefined ||
    status === ProcessStatusEnum.PROCESSING ||
    status === "PROCESSING" ||
    String(status) === String(ProcessStatusEnum.PROCESSING)

const OutboundSkuInfo = observer((props: OutboundSkuInfoProps) => {
    const { isActive } = props
    const { t } = useTranslation()
    const { workStationEvent, onActionDispatch } = useWorkStation()

    const operationViews = useMemo(
        () => Array.from(workStationEvent?.skuArea?.operationViews || []),
        [workStationEvent]
    )

    // The scanned SKU is the view whose tasks are being processed; fall back to
    // the first pending view so the panel is not blank before a scan.
    const scannedSkuInfo =
        operationViews.find((item) =>
            Array.from(item.operationTaskDTOs || []).some((task) =>
                isProcessing(task.taskStatus)
            )
        ) || operationViews[0]

    const tasks = useMemo(
        () => Array.from(scannedSkuInfo?.operationTaskDTOs || []),
        [scannedSkuInfo]
    )

    const toBeOperatedQty = tasks.reduce(
        (sum, task) => sum + (Number(task.toBeOperatedQty) || 0),
        0
    )

    const barcode =
        scannedSkuInfo?.skuMainDataDTO?.skuBarcode?.barcodes?.[0] ||
        scannedSkuInfo?.skuMainDataDTO?.skuCode
    const imageUrl = scannedSkuInfo?.skuMainDataDTO?.skuAttribute?.imageUrl
    const attributes = scannedSkuInfo?.skuBatchAttributeDTO?.skuAttributes
    const attributeEntries = attributes ? Object.entries(attributes) : []

    const inputRef = useRef<InputRef>(null)
    const [state, setState] = useState("")

    const handleChange = debounce(async (value?: string) => {
        const skuCode = state || value
        if (skuCode) {
            await onActionDispatch({
                eventCode: "SCAN_BARCODE",
                data: skuCode
            })
        }
        setState("") // 清空输入框
    }, DEBOUNCE_TIME)

    // 扫描完成处理函数
    const onScanComplete = (value: string) => {
        if (!isActive) return
        void handleChange(value)
    }

    useBarcodeScanner(onScanComplete)

    useEffect(() => {
        if (isActive && inputRef.current) {
            inputRef.current.focus()
        }
    }, [isActive])

    return (
        <div className="picking-pick">
            <div className="picking-pick__scan">
                <label
                    className="picking-field-label"
                    htmlFor="picking-scan-input"
                >
                    {t("skuArea.scanBarcode")}
                </label>
                <Input
                    id="picking-scan-input"
                    className="picking-scan-input"
                    data-testid="scanSkuCode"
                    value={state}
                    autoComplete="off"
                    placeholder={t(
                        "outbound.station.picking.scanItemPlaceholder"
                    )}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        setState(e.target.value.trim())
                        inputRef.current?.focus()
                    }}
                    ref={inputRef}
                    onPressEnter={() => handleChange()}
                />
            </div>

            {!scannedSkuInfo && (
                <div className="picking-pick__await">
                    {t("outbound.station.picking.awaitSku")}
                </div>
            )}

            {scannedSkuInfo && (
                <div className="picking-pick__body">
                    <div className="picking-pick__identity">
                        {imageUrl && (
                            <div
                                className="picking-pick__image"
                                style={{
                                    backgroundImage: `url(${imageUrl})`
                                }}
                                aria-hidden="true"
                            />
                        )}
                        <div className="picking-pick__meta">
                            <div
                                className="picking-pick__barcode"
                                data-testid="skuCode"
                            >
                                {barcode}
                            </div>
                            <div className="picking-pick__name">
                                {scannedSkuInfo.skuMainDataDTO?.skuName}
                            </div>
                            {attributeEntries.length > 0 && (
                                <dl className="picking-pick__attrs">
                                    {attributeEntries.map(([key, value]) => (
                                        <div
                                            className="picking-pick__attr"
                                            key={key}
                                        >
                                            <dt title={key}>{key}</dt>
                                            <dd title={String(value)}>
                                                {value}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                        </div>
                    </div>

                    <div className="picking-pick__qty">
                        <span className="picking-pick__qty-label">
                            {t("skuArea.numberOfPicking")}
                        </span>
                        <span
                            className="picking-pick__qty-value"
                            aria-live="polite"
                        >
                            {toBeOperatedQty || 0}
                        </span>
                        <span className="picking-pick__qty-unit">
                            {t("outbound.station.picking.pieces")}
                        </span>
                    </div>
                </div>
            )}
        </div>
    )
})

export default OutboundSkuInfo
