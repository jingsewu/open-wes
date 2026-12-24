import React from "react"
import { useTranslation } from "react-i18next"
import GrafanaDashboard from "./GrafanaDashboard"

const MonitoringInfrastructure: React.FC = () => {
    const { t } = useTranslation()
    return (
        <GrafanaDashboard
            dashboardUid="openwes-infra"
            dashboardSlug="infrastructure"
            title={t("monitoring.infrastructure.title")}
        />
    )
}

export default MonitoringInfrastructure
