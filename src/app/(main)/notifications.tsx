import NotificationsList from "@/src/components/NotificationsList";
import { useTranslation } from "@/src/hooks/useTranslation";
import React from "react";

export default function PatientNotifications() {
    const { t } = useTranslation();

    return <NotificationsList role="patient" mode="user" title={t("navigation.notifications")} />;
}