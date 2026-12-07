
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/config/db";
import Internship from "@/models/Internship";
import { requireRecruiter } from "@/lib/auth/requireRecruiter";
import { requireVerifiedEmail } from "@/lib/auth/requireVerifiedEmail";
import { getRecruiterCompany } from "@/lib/auth/getRecruiterCompany";
import { assessInternship } from "@/lib/verification/verificationService";
import { notifyUser } from "@/lib/notifications/notificationService";

export async function POST(request, { params }) {
    try {
        const { internshipId } = await params;

        if (!mongoose.isValidObjectId(internshipId)) {
            return NextResponse.json(
                { success: false, message: "Invalid internship ID." },
                { status: 400 }
            );
        }

        await connectDB();

        const { user, error } = await requireRecruiter();

        if (error) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: error.status }
            );
        }

        // Require verified email before submitting an internship.
        const verification = requireVerifiedEmail(user);

        if (!verification.authorized) {
            return NextResponse.json(
                verification.response,
                { status: 403 }
            );
        }

        const company = await getRecruiterCompany(user._id);

        if (!company) {
            return NextResponse.json(
                { success: false, message: "No company is associated with this recruiter." },
                { status: 404 }
            );
        }

        const internship = await Internship.findOne({
            _id: internshipId,
            companyId: company._id,
            createdBy: user._id,
        });

        if (!internship) {
            return NextResponse.json(
                { success: false, message: "Internship not found." },
                { status: 404 }
            );
        }

        if (internship.status !== "draft") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Only draft internships can be submitted.",
                },
                { status: 409 }
            );
        }

        if (
            !internship.title?.trim() ||
            !internship.description?.trim() ||
            !internship.category?.trim()
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Complete the internship title, description, and category before submitting.",
                },
                { status: 400 }
            );
        }

        if (
            internship.applicationMethod === "external" &&
            !internship.applicationUrl
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Add an application URL before submitting.",
                },
                { status: 400 }
            );
        }

        if (
            internship.applicationMethod === "internal" &&
            internship.applicationUrl
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Remove the application URL before submitting an internal application.",
                },
                { status: 400 }
            );
        }

        internship.status = "pending";
        await internship.save();

        const assessmentResult = await assessInternship(internshipId, {
            assessedBy: user._id,
        });

        if (assessmentResult.assessment.decision === "approved") {
            await notifyUser({
                recipientId: user._id,
                event: "internship_approved",
                type: "verification_update",
                title: "Internship verified and published",
                message: `Your internship "${internship.title}" has passed automated verification and is now published.`,
                entityType: "internship",
                entityId: internship._id,
                dedupeKey: `internship-approved:${assessmentResult.assessment._id}`,
            });
        } else if (assessmentResult.assessment.decision === "rejected") {
            await notifyUser({
                recipientId: user._id,
                event: "internship_rejected",
                type: "risk_alert",
                title: "Internship listing rejected",
                message: `Your internship "${internship.title}" was rejected by automated risk assessment. Review the assessment details in your recruiter dashboard.`,
                entityType: "internship",
                entityId: internship._id,
                dedupeKey: `internship-rejected:${assessmentResult.assessment._id}`,
            });
        }

        const updatedInternship = await Internship.findById(internshipId);

        const decisionMessage =
            assessmentResult.assessment.decision === "approved"
                ? "Internship verified and published successfully."
                : assessmentResult.assessment.decision === "rejected"
                    ? "Internship was rejected by automated risk assessment."
                    : "Internship assessment completed. The listing remains pending review.";

        return NextResponse.json(
            {
                success: true,
                message: decisionMessage,
                data: {
                    internship: updatedInternship,
                    assessment: assessmentResult.assessment,
                },
            },
            { status: 200 }
        );

    } catch (error) {
        console.error("Submit Internship Error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to submit internship." },
            { status: 500 }
        );
    }
}
