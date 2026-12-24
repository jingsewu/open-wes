import React, { memo, useEffect, useMemo, useRef, useState } from "react"
import { Alert, Button, Spin } from "antd"
import { Search, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import store from "@/stores"
import { request_work_station } from "@/pages/wms/station/constants/constant"
import StationKioskBar from "./StationKioskBar"
import "./BindStation.scss"

interface BindStationProps {
    onStationSelected: (id: string) => void
}

interface StationOption {
    id: string
    stationCode?: string
    stationName?: string
}

interface StationSearchResponse {
    data?: {
        items?: StationOption[]
    }
}

const BindStation = ({ onStationSelected }: BindStationProps) => {
    const { t } = useTranslation()
    const [selectedId, setSelectedId] = useState("")
    const [options, setOptions] = useState<StationOption[]>([])
    const [loading, setLoading] = useState(false)
    const [fetchError, setFetchError] = useState("")
    const [query, setQuery] = useState("")
    const [reloadToken, setReloadToken] = useState(0)
    const firstRadioRef = useRef<HTMLInputElement | null>(null)
    const didInitialFocus = useRef(false)

    useEffect(() => {
        let isMounted = true

        const fetchStations = async () => {
            try {
                setLoading(true)
                setFetchError("")
                const res = (await request_work_station(
                    store.warehouse.code
                )) as StationSearchResponse
                if (!isMounted) return
                setOptions(res?.data?.items || [])
            } catch (error: unknown) {
                if (!isMounted) return
                const message = error instanceof Error ? error.message : ""
                setFetchError(message || t("station.bind.fetchError"))
            } finally {
                if (isMounted) setLoading(false)
            }
        }

        void fetchStations()
        return () => {
            isMounted = false
        }
    }, [store.warehouse.code, reloadToken, t])

    // The floor entry is keyboard-first: put focus on the first station once
    // the list has loaded so arrows + Enter work without a mouse.
    useEffect(() => {
        if (!loading && !fetchError && options.length > 0 && !didInitialFocus.current) {
            didInitialFocus.current = true
            firstRadioRef.current?.focus()
        }
    }, [loading, fetchError, options.length])

    const filteredOptions = useMemo(() => {
        const needle = query.trim().toLowerCase()
        if (!needle) return options
        return options.filter((station) => {
            const name = (station.stationName || "").toLowerCase()
            const code = (station.stationCode || "").toLowerCase()
            return name.includes(needle) || code.includes(needle)
        })
    }, [options, query])

    const selectedStation = filteredOptions.find((station) => station.id === selectedId)

    const clearSearch = () => {
        setQuery("")
        firstRadioRef.current?.focus()
    }

    return (
        <div className="station-bind">
            <StationKioskBar />
            <main className="station-bind__main">
                <div className="station-bind__panel">
                    <header className="station-bind__head">
                        <h1 id="station-bind-title" className="station-bind__title">
                            {t("station.bind.title")}
                        </h1>
                        <p className="station-bind__subtitle">
                            {t("station.bind.subtitle")}
                        </p>
                    </header>

                    {fetchError && (
                        <Alert
                            message={t("station.bind.fetchError")}
                            description={fetchError}
                            type="error"
                            showIcon
                            action={
                                <Button
                                    size="small"
                                    onClick={() => setReloadToken((value) => value + 1)}
                                >
                                    {t("station.bind.retry")}
                                </Button>
                            }
                        />
                    )}

                    <div className="station-bind__search">
                        <Search
                            size={16}
                            className="station-bind__search-icon"
                            aria-hidden="true"
                        />
                        <input
                            type="search"
                            className="station-bind__search-input"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder={t("station.bind.searchPlaceholder")}
                            aria-label={t("station.bind.searchLabel")}
                            disabled={loading || !!fetchError || options.length === 0}
                        />
                        {query && (
                            <button
                                type="button"
                                className="station-bind__search-clear"
                                onClick={clearSearch}
                                aria-label={t("station.bind.clearSearch")}
                                title={t("station.bind.clearSearch")}
                            >
                                <X size={14} aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    <Spin spinning={loading}>
                        <div
                            className="station-bind__list"
                            role="radiogroup"
                            aria-labelledby="station-bind-title"
                        >
                            {!loading && !fetchError && options.length === 0 && (
                                <p className="station-bind__empty">
                                    {t("station.bind.noStations")}
                                </p>
                            )}
                            {!loading && options.length > 0 && filteredOptions.length === 0 && (
                                <div className="station-bind__empty">
                                    <p>{t("station.bind.noMatch")}</p>
                                    <button
                                        type="button"
                                        className="station-bind__empty-clear"
                                        onClick={clearSearch}
                                    >
                                        {t("station.bind.clearSearch")}
                                    </button>
                                </div>
                            )}
                            {filteredOptions.map((station, index) => {
                                const selected = selectedStation?.id === station.id
                                return (
                                    <label
                                        key={station.id}
                                        className={
                                            selected
                                                ? "station-bind__option station-bind__option--selected"
                                                : "station-bind__option"
                                        }
                                    >
                                        <span className="station-bind__option-text">
                                            <span className="station-bind__option-name">
                                                {station.stationName || station.stationCode}
                                            </span>
                                            {station.stationCode && (
                                                <span className="station-bind__option-code">
                                                    {station.stationCode}
                                                </span>
                                            )}
                                        </span>
                                        <input
                                            ref={index === 0 ? firstRadioRef : undefined}
                                            type="radio"
                                            name="stationId"
                                            value={station.id}
                                            checked={selected}
                                            onChange={() => setSelectedId(station.id)}
                                            className="station-bind__radio"
                                        />
                                    </label>
                                )
                            })}
                        </div>
                    </Spin>

                    <Button
                        type="primary"
                        size="large"
                        block
                        className="station-bind__confirm"
                        disabled={!selectedStation || loading || !!fetchError}
                        onClick={() => selectedStation && onStationSelected(selectedStation.id)}
                    >
                        {t("station.bind.confirm")}
                    </Button>
                </div>
            </main>
        </div>
    )
}

export default memo(BindStation)
