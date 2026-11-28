import { enforceRateLimit, rateLimitResponse } from "@/lib/security/rateLimit";

import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/config/db";
import RiskAssessment from "@/models/RiskAssessment";
import VerificationRecord from "@/models/VerificationRecord";

export async function GET(request, { params }) {
    try {
        const rate = await enforceRateLimit(request, {
            key: "public-verification",
            limit: 60,
            windowMs: 60_000,
        });
        if (!rate.allowed) return rateLimitResponse(NextResponse, rate.retryAfter);

        const { internshipId } = await params;

        if (!mongoose.isValidObjectId(internshipId)) {
            return NextResponse.json({
                success: false,
                message: "Invalid internship ID.",
            }, { status: 400 });
        }

        await connectDB();

        const assessment = await RiskAssessment.findOne({
            internshipId,
            status: { $ne: "superseded" },
        })
            .select("score severity decision triggeredRules.ruleId triggeredRules.description triggeredRules.weight triggeredRules.observed reasons confidence status ruleSetVersion assessedAt evidenceRefs")
            .sort({ assessedAt: -1 })
            .lean();

        if (!assessment) {
            return NextResponse.json({
                success: false,
                message: "No risk assessment found for this internship.",
            }, { status: 404 });
        }

        const verificationIds = assessment.evidenceRefs
            .filter((ref) => ref.sourceType === "verification")
            .map((ref) => ref.sourceId);

        const verificationRecords = await VerificationRecord.find({
            _id: { $in: verificationIds },
            internshipId,
        })
            .select("checkType status method evidence.type evidence.sourceUrl evidence.description evidence.capturedAt checkedAt createdAt")
            .sort({ createdAt: -1 })
            .lean();

        return NextResponse.json({
            success: true,
            data: {
                assessment: {
                    score: assessment.score,
                    severity: assessment.severity,
                    decision: assessment.decision,
                    triggeredRules: assessment.triggeredRules,
                    reasons: assessment.reasons,
                    confidence: assessment.confidence,
                    status: assessment.status,
                    ruleSetVersion: assessment.ruleSetVersion,
                    assessedAt: assessment.assessedAt,
                },
                verificationRecords,
            },
        }, { status: 200 });

    } catch (error) {
        console.error("Fetch Assessment Error:", error);

        return NextResponse.json({
            success: false,
            message: "Unable to retrieve risk assessment.",
        }, { status: 500 });
    }
}
