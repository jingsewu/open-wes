import React from "react"
import { useHistory, useLocation } from "react-router"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import "./DeepLinkFilterChips.scss"

export interface DeepLinkFilter {
    /** Query parameter name, matching the CRUD filter field name. */
    param: string
    /** Locale key for the filter label. */
    labelKey: string
    /** Raw filter value -> locale key for its display label. */
    valueLabels: Record<string, string>
}

/**
 * Shows a clearable "current filter" bar when a list page is opened from a
 * dashboard deep link (e.g. inbound orders filtered to `inboundPlanOrderStatus=ACCEPTING`).
 *
 * Pair the wrapped page with `crudPage({ syncLocation: true })` so the CRUD reads
 * the filter from the URL query. The wrapped page is keyed by the active filter
 * values so arriving with a different deep link (or clearing it) starts the CRUD
 * from the URL query instead of merging into a previously cached filter state.
 */
export function withDeepLinkFilters<P extends object>(
    Component: React.ComponentType<P>,
    filters: DeepLinkFilter[]
): React.FC<P> {
    const DeepLinkedPage: React.FC<P> = (props) => {
        const location = useLocation()
        const history = useHistory()
        const { t } = useTranslation()

        const searchParams = new URLSearchParams(location.search)
        const active = filters.reduce<Array<DeepLinkFilter & { value: string }>>(
            (list, filter) => {
                const value = searchParams.get(filter.param)
                if (value) {
                    list.push({...filter, value})
                }
                return list
            },
            []
        )
        const filterKey = active.map((filter) => `${filter.param}=${filter.value}`).join("&")

        const clearFilters = () => {
            history.replace(location.pathname)
        }

        return (
            <>
                {active.length > 0 && (
                    <div className="owes-deeplink-bar" role="status" aria-live="polite">
                        <span className="owes-deeplink-bar__label">
                            {t("common.activeFilters")}
                        </span>
                        {active.map((filter) => (
                            <span key={filter.param} className="owes-deeplink-bar__chip">
                                {t(filter.labelKey)}:{" "}
                                {t(filter.valueLabels[filter.value] || filter.value)}
                            </span>
                        ))}
                        <button
                            type="button"
                            className="owes-deeplink-bar__clear"
                            onClick={clearFilters}
                        >
                            <X size={13} aria-hidden="true" />
                            {t("common.clearFilters")}
                        </button>
                    </div>
                )}
                <Component key={filterKey || "all"} {...(props as P)} />
            </>
        )
    }
    return DeepLinkedPage
}
