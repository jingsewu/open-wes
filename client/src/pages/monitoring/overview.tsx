import React from "react"
import { useTranslation } from "react-i18next"
import GrafanaDashboard from "./GrafanaDashboard"

const MonitoringOverview: React.FC = () => {
    const { t } = useTranslation()
    return (
        <GrafanaDashboard
            dashboardUid="openwes-overview"
            dashboardSlug="overview"
            title={t("monitoring.overview.title")}
        />
    )
}

export default MonitoringOverview
