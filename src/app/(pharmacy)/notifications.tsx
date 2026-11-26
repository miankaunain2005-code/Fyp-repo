import NotificationsList from "@/src/components/NotificationsList";
import { useTranslation } from "@/src/hooks/useTranslation";
import React from "react";

export default function PharmacyNotifications() {
    const { t } = useTranslation();

    return (
        <NotificationsList
            role="pharmacy"
            title={t("pharmacy.notifications.title")}
        />
    );
}