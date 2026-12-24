import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { AlertCircle, RefreshCw } from "lucide-react"
import "./monitoring.scss"

interface GrafanaDashboardProps {
    dashboardUid: string
    dashboardSlug: string
    /** Visible, accessible name for the embedded dashboard. */
    title?: string
}

interface OpenWesRuntimeConfig {
    /**
     * Base URL Grafana is reachable at from the browser, e.g. "https://wms.example.com/grafana".
     * Defaults to <protocol>//<current host>:3000 for local / VPN deployments.
     */
    grafanaBaseUrl?: string
}

declare global {
    interface Window {
        __OPENWES_CONFIG__?: OpenWesRuntimeConfig
    }
}

const PROBE_TIMEOUT_MS = 5000

function resolveGrafanaBaseUrl(): string {
    const configured = window.__OPENWES_CONFIG__?.grafanaBaseUrl
    if (typeof configured === "string" && configured.trim()) {
        return configured.trim().replace(/\/+$/, "")
    }
    return `${window.location.protocol}//${window.location.hostname}:3000`
}

/**
 * Reachability probe: an opaque no-cors request resolves for any HTTP response
 * and rejects on connection refused, DNS failure, timeout or mixed-content block.
 */
async function probeGrafana(baseUrl: string): Promise<boolean> {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)
    try {
        await fetch(`${baseUrl}/api/health`, {
            mode: "no-cors",
            cache: "no-store",
            signal: controller.signal
        })
        return true
    } catch {
        return false
    } finally {
        window.clearTimeout(timer)
    }
}

type Status = "checking" | "ready" | "unavailable"

const GrafanaDashboard: React.FC<GrafanaDashboardProps> = ({
    dashboardUid,
    dashboardSlug,
    title
}) => {
    const { t } = useTranslation()
    const baseUrl = useMemo(resolveGrafanaBaseUrl, [])
    const src = `${baseUrl}/d/${dashboardUid}/${dashboardSlug}?kiosk`
    const [status, setStatus] = useState<Status>("checking")
    const [attempt, setAttempt] = useState(0)
    const mountedRef = useRef(true)

    useEffect(() => {
        mountedRef.current = true
        return () => {
            mountedRef.current = false
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        setStatus("checking")
        void probeGrafana(baseUrl).then((reachable) => {
            if (!cancelled && mountedRef.current) {
                setStatus(reachable ? "ready" : "unavailable")
            }
        })
        return () => {
            cancelled = true
        }
    }, [baseUrl, attempt])

    if (status === "checking") {
        return (
            <div className="monitoring-state" role="status" aria-live="polite">
                <span className="monitoring-state__spinner" aria-hidden="true" />
                <p>{t("monitoring.loading")}</p>
            </div>
        )
    }

    if (status === "unavailable") {
        return (
            <div className="monitoring-state monitoring-state--error" role="alert">
                <AlertCircle size={28} className="monitoring-state__icon" aria-hidden="true" />
                <h2 className="monitoring-state__title">
                    {t("monitoring.unavailable.title")}
                </h2>
                <p className="monitoring-state__desc">
                    {t("monitoring.unavailable.description")}
                </p>
                <p className="monitoring-state__url">
                    {t("monitoring.unavailable.url", {
                        url: baseUrl,
                        // The URL is a plain address, not user HTML — keep "//" intact.
                        interpolation: { escapeValue: false }
                    })}
                </p>
                <button
                    type="button"
                    className="monitoring-state__retry"
                    onClick={() => setAttempt((value) => value + 1)}
                >
                    <RefreshCw size={14} aria-hidden="true" />
                    {t("monitoring.retry")}
                </button>
            </div>
        )
    }

    return (
        <iframe
            className="monitoring-frame"
            src={src}
            title={title || dashboardSlug}
            loading="lazy"
            onError={() => setStatus("unavailable")}
        />
    )
}

export default GrafanaDashboard
