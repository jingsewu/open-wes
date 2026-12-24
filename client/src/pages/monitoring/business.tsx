import React from "react"
import { useTranslation } from "react-i18next"
import GrafanaDashboard from "./GrafanaDashboard"

const MonitoringBusiness: React.FC = () => {
    const { t } = useTranslation()
    return (
        <GrafanaDashboard
            dashboardUid="openwes-business"
            dashboardSlug="business"
            title={t("monitoring.business.title")}
        />
    )
}

export default MonitoringBusiness
