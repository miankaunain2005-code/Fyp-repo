import { appText, appTranslate } from "@/src/utils/appLanguage";

export const labStatusLabel = (s: string) => {
    const labels: Record<string, string> = {
        Requested: appTranslate("status.requested"),
        "Sample Collected": appTranslate("status.sampleCollected"),
        Processing: appTranslate("status.processing"),
        "Report Ready": appTranslate("status.reportReady"),
        Delivered: appTranslate("status.delivered"),
    };

    return labels[s] || s;
};

export const apptStatusLabel = (s: string) => {
    const labels: Record<string, string> = {
        Pending: appTranslate("status.pending"),
        Completed: appTranslate("status.completed"),
        Cancelled: appTranslate("status.cancelled"),
    };

    return labels[s] || s;
};