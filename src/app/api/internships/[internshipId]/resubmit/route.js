import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import Internship from "@/models/Internship";
import RiskAssessment from "@/models/RiskAssessment";
import { requireRecruiter } from "@/lib/auth/requireRecruiter";
import { getRecruiterCompany } from "@/lib/auth/getRecruiterCompany";
import { assessInternship } from "@/lib/verification/verificationService";
import { notifyUser } from "@/lib/notifications/notificationService";

const ALLOWED_FIELDS = [
    "title", "description", "category", "requiredSkills", "preferredSkills",
    "stipend", "duration", "workMode", "location", "eligibility",
    "applicationMethod", "applicationUrl", "applicationDeadline",
];

function validateBody(body) {
    if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length) {
        return "Updated internship information is required.";
    }

    if (Object.keys(body).some((field) => !ALLOWED_FIELDS.includes(field))) {
        return "Unsupported or protected fields were supplied.";
    }

    for (const field of ["title", "description", "category"]) {
        if (typeof body[field] !== "string" || !body[field].trim()) {
            return "Title, description and category are required.";
        }
    }

    for (const field of ["stipend", "duration", "location", "eligibility"]) {
        if (
            Object.hasOwn(body, field) &&
            body[field] !== null &&
            (typeof body[field] !== "object" || Array.isArray(body[field]))
        ) {
            return `${field} must be an object.`;
        }
    }

    for (const field of ["requiredSkills", "preferredSkills"]) {
        if (Object.hasOwn(body, field) && !Array.isArray(body[field])) {
            return `${field} must be an array.`;
        }
    }

    if (!["internal", "external"].includes(body.applicationMethod)) {
        return "Select a valid application method.";
    }

    if (body.applicationMethod === "external") {
        try {
            const url = new URL(body.applicationUrl);

            if (
                !["http:", "https:"].includes(url.protocol) ||
                !url.hostname ||
                url.username ||
                url.password
            ) {
                return "A valid HTTP or HTTPS application URL is required.";
            }
        } catch {
            return "A valid application URL is required.";
        }
    }

    if (body.applicationMethod === "internal" && body.applicationUrl) {
        return "Remove the application URL when using internal applications.";
    }

    return null;
}

export async function PATCH(request, { params }) {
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

        const company = await getRecruiterCompany(user._id);

        if (!company) {
            return NextResponse.json(
                {
                    success: false,
                    message: "No company is associated with this recruiter.",
                },
                { status: 404 }
            );
        }

        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid JSON request body." },
                { status: 400 }
            );
        }

        const validationError = validateBody(body);

        if (validationError) {
            return NextResponse.json(
                { success: false, message: validationError },
                { status: 400 }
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

        if (internship.status !== "pending") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Only pending internships can be resubmitted.",
                },
                { status: 409 }
            );
        }

        const latestAssessment = await RiskAssessment.findOne({
            internshipId: internship._id,
            status: { $in: ["completed", "needs_review"] },
        }).sort({ assessedAt: -1 });

        if (latestAssessment?.decision !== "needs_review") {
            return NextResponse.json(
                {
                    success: false,
                    message: "This internship is not awaiting recruiter changes.",
                },
                { status: 409 }
            );
        }

        const fieldsToSet = {};

        for (const field of ALLOWED_FIELDS) {
            if (Object.hasOwn(body, field)) {
                fieldsToSet[field] = body[field];
            }
        }

        // Optimistic concurrency prevents simultaneous duplicate resubmissions.
        const updatedInternship = await Internship.findOneAndUpdate(
            {
                _id: internship._id,
                companyId: company._id,
                createdBy: user._id,
                status: "pending",
                __v: internship.__v ?? 0,
            },
            {
                $set: fieldsToSet,
                $inc: { __v: 1 },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!updatedInternship) {
            return NextResponse.json(
                {
                    success: false,
                    message: "This listing changed in another request. Refresh and try again.",
                },
                { status: 409 }
            );
        }

        const result = await assessInternship(
            String(updatedInternship._id),
            { assessedBy: user._id }
        );

        const decision = result.assessment.decision;
        const assessment = result.assessment;

        if (decision === "approved") {
            await notifyUser({
                recipientId: user._id,
                event: "internship_approved",
                type: "verification_update",
                title: "Internship verified and published",
                message: `Your corrected internship "${updatedInternship.title}" has passed automated verification and is now published.`,
                entityType: "internship",
                entityId: updatedInternship._id,
                dedupeKey: `internship-approved:${assessment.id}`,
            });
        } else if (decision === "rejected") {
            await notifyUser({
                recipientId: user._id,
                event: "internship_rejected",
                type: "risk_alert",
                title: "Internship listing rejected",
                message: `Your corrected internship "${updatedInternship.title}" was rejected by automated risk assessment. Review the assessment details in your recruiter dashboard.`,
                entityType: "internship",
                entityId: updatedInternship._id,
                dedupeKey: `internship-rejected:${assessment.id}`,
            });
        }

        const message = decision === "approved"
            ? "Your updated internship has been approved and published."
            : decision === "rejected"
                ? "The updated internship was rejected by automated risk assessment."
                : "The updated internship is still pending. Check your email for the new assessment reasons.";

        return NextResponse.json({
            success: true,
            message,
            data: {
                internship: await Internship.findById(updatedInternship._id),
                assessment,
            },
        });
    } catch (error) {
        console.error("Resubmit Internship Error:", error);

        if (
            error instanceof mongoose.Error.ValidationError ||
            error instanceof mongoose.Error.CastError
        ) {
            return NextResponse.json(
                { success: false, message: "Invalid internship information." },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { success: false, message: "Unable to resubmit internship." },
            { status: 500 }
        );
    }
}