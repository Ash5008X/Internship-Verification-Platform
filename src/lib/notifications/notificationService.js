import "server-only";

import Notification from "@/models/Notification";
import NotificationPreference from "@/models/NotificationPreference";
import NotificationDelivery from "@/models/NotificationDelivery";
import User from "@/models/User";
import { sendEventNotificationEmail } from "@/lib/email/sendEventNotificationEmail";

const EVENT_PREFERENCE = {
    application_submitted: "emailApplications",
    application_withdrawn: "emailApplications",
    application_status: "applicationStatus",
    internship_approved: "emailUpdates",
    internship_rejected: "emailUpdates",
    internship_needs_review: "emailUpdates",
    feedback_submitted: "emailFeedback",
    feedback_replied: "experienceUpdates",
};

function idOf(value) {
    return value?._id || value || null;
}

export async function notifyUser({
    recipientId,
    event,
    type = "system",
    title,
    message,
    entityType = "other",
    entityId = null,
    dedupeKey,
    actionUrl = null,
    emailSubject = null,
    sendEmail = true,
}) {
    const userId = idOf(recipientId);
    if (!userId || !event || !title || !message) {
        return { notification: "skipped", email: "skipped" };
    }

    const key = dedupeKey || `${event}:${String(entityId || userId)}:${Date.now()}`;
    let notification = null;
    try {
        const result = await Notification.findOneAndUpdate(
            { dedupeKey: key },
            {
                $setOnInsert: {
                    userId,
                    type,
                    title,
                    message,
                    entityType,
                    entityId,
                    dedupeKey: key,
                    isRead: false,
                    readAt: null,
                },
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        notification = result;
    } catch (error) {
        // A duplicate key means another request already inserted the same event.
        if (error?.code !== 11000) {
            console.error("Notification creation failed:", error);
            return { notification: "failed", email: "skipped" };
        }
        notification = await Notification.findOne({ dedupeKey: key }).lean();
    }

    if (!sendEmail) return { notification: "sent", email: "skipped" };

    try {
        const [user, preferences] = await Promise.all([
            User.findById(userId).select("name email").lean(),
            NotificationPreference.findOne({ userId }).lean(),
        ]);

        const preferenceKey = EVENT_PREFERENCE[event];
        const emailEnabled = preferenceKey
            ? preferences?.[preferenceKey] !== false
            : true;

        if (!user?.email || !emailEnabled) {
            return { notification: "sent", email: "skipped" };
        }

        const deliveryKey = `email:${key}`;
        const existingDelivery = await NotificationDelivery.findOne({ dedupeKey: deliveryKey }).lean();
        if (existingDelivery?.status === "sent") {
            return { notification: "sent", email: "already_sent" };
        }

        try {
            await sendEventNotificationEmail({
                to: user.email,
                recipientName: user.name,
                title,
                message,
                actionUrl,
                subject: emailSubject || title,
            });

            await NotificationDelivery.findOneAndUpdate(
                { dedupeKey: deliveryKey },
                {
                    $set: {
                        userId,
                        notificationId: notification?._id || null,
                        event,
                        channel: "email",
                        recipient: user.email,
                        status: "sent",
                        subject: emailSubject || title,
                        error: "",
                        attemptedAt: new Date(),
                        sentAt: new Date(),
                    },
                },
                { upsert: true, new: true }
            );
            return { notification: "sent", email: "sent" };
        } catch (error) {
            await NotificationDelivery.findOneAndUpdate(
                { dedupeKey: deliveryKey },
                {
                    $set: {
                        userId,
                        notificationId: notification?._id || null,
                        event,
                        channel: "email",
                        recipient: user.email,
                        status: "failed",
                        subject: emailSubject || title,
                        error: String(error?.message || error).slice(0, 1000),
                        attemptedAt: new Date(),
                        sentAt: null,
                    },
                },
                { upsert: true }
            ).catch((logError) => console.error("Email delivery log failed:", logError));

            console.error("Notification email failed:", error);
            return { notification: "sent", email: "failed" };
        }
    } catch (error) {
        console.error("Notification preference/email lookup failed:", error);
        return { notification: "sent", email: "failed" };
    }
}
