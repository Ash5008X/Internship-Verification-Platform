import Notification from "@/models/Notification";
import User from "@/models/User";
import RiskAssessment from "@/models/RiskAssessment";
import { sendPendingReviewEmail } from "@/lib/email/sendPendingReviewEmail";

export async function sendPendingReviewAlerts({ internship, assessment, verificationChecks = [] }) {
    if (!internship || !assessment || assessment.decision !== "needs_review") {
        return { notification: "skipped", email: "skipped" };
    }

    const recruiter = await User.findById(internship.createdBy).select("name email").lean();
    if (!recruiter) {
        console.error("Pending-review alert could not find recruiter:", String(internship.createdBy));
        return { notification: "failed", email: "failed" };
    }

    const dedupeKey = `risk-assessment:${assessment._id}`;
    let notificationStatus = "sent";

    try {
        await Notification.updateOne(
            { dedupeKey },
            { $setOnInsert: {
                userId: recruiter._id,
                type: "risk_alert",
                title: "Internship pending",
                message: "Your internship is pending. Resubmit your request, withdraw the listing, or create a new one. Check your email for the exact reasons.",
                entityType: "internship",
                entityId: internship._id,
                dedupeKey,
            } },
            { upsert: true }
        );
        await RiskAssessment.updateOne(
            { _id: assessment._id, notificationSentAt: null },
            { $set: { notificationSentAt: new Date() } }
        );
    } catch (error) {
        notificationStatus = "failed";
        console.error("Pending-review notification delivery failed:", error);
    }

    let emailStatus = "sent";
    if (!assessment.emailSentAt) {
        try {
            await sendPendingReviewEmail({
                email: recruiter.email,
                recruiterName: recruiter.name,
                internshipTitle: internship.title,
                internshipId: String(internship._id),
                assessment,
                verificationChecks,
            });
            await RiskAssessment.updateOne(
                { _id: assessment._id, emailSentAt: null },
                { $set: { emailSentAt: new Date(), emailDeliveryError: null } }
            );
        } catch (error) {
            emailStatus = "failed";
            console.error("Pending-review email delivery failed:", error);
            await RiskAssessment.updateOne(
                { _id: assessment._id },
                { $set: { emailDeliveryError: String(error?.message || error).slice(0, 1000) } }
            ).catch((updateError) => console.error("Unable to save email delivery error:", updateError));
        }
    } else {
        emailStatus = "already_sent";
    }

    return { notification: notificationStatus, email: emailStatus };
}
