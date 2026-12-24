import React from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { ArrowLeft, Monitor } from "lucide-react"
import "./StationKioskBar.scss"

export const CONSOLE_HOME_PATH = "/wms/dashboard"

interface StationKioskBarProps {
    /** Left-hand title. Defaults to the workstation label. */
    label?: string
}

/**
 * Minimal top bar for workstation kiosk routes (/wms/workStation*), which
 * render without the admin shell. Keeps an explicit, keyboard-reachable way
 * back to the console.
 */
const StationKioskBar: React.FC<StationKioskBarProps> = ({ label }) => {
    const { t } = useTranslation()
    return (
        <header className="station-kiosk-bar">
            <span className="station-kiosk-bar__brand">
                <Monitor size={16} aria-hidden="true" />
                {label || t("station.operatingStation")}
            </span>
            <Link to={CONSOLE_HOME_PATH} className="station-kiosk-bar__back">
                <ArrowLeft size={14} aria-hidden="true" />
                {t("station.bind.backToConsole")}
            </Link>
        </header>
    )
}

export default StationKioskBar
