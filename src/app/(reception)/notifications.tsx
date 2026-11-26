
import NotificationsList from "@/src/components/NotificationsList";
import { useTranslation } from "@/src/hooks/useTranslation";
import React from "react";

export default function ReceptionNotifications() {
    const { t } = useTranslation();

    return (
        <NotificationsList
            role="reception"
            title={t("reception.notifications.title")}
        />
    );
}
