import React from "react"
import { useTranslation } from "react-i18next"
import GrafanaDashboard from "./GrafanaDashboard"

const MonitoringJvm: React.FC = () => {
    const { t } = useTranslation()
    return (
        <GrafanaDashboard
            dashboardUid="openwes-jvm"
            dashboardSlug="jvm"
            title={t("monitoring.jvm.title")}
        />
    )
}

export default MonitoringJvm
