import NotificationsList from "@/src/components/NotificationsList";
import { useTranslation } from "@/src/hooks/useTranslation";
import React from "react";

export default function DoctorNotifications() {
    const { t } = useTranslation();

    return (
        <NotificationsList
            role="doctor"
            mode="user"
            title={t("doctor.notifications")}
        />
    );
}