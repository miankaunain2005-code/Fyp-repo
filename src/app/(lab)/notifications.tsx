import NotificationsList from "@/src/components/NotificationsList";
import { useTranslation } from "@/src/hooks/useTranslation";
import React from "react";

export default function LabNotifications() {
    const { t } = useTranslation();

    return (
        <NotificationsList
            role="lab"
            title={t("lab.navigation.alerts")}
        />
    );
}