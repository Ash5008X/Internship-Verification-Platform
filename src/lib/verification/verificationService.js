
import mongoose from "mongoose";
import { connectDB } from "../../config/db.js";
import Internship from "../../models/Internship.js";
import Company from "../../models/Company.js";
import VerificationRecord from "../../models/VerificationRecord.js";
import RiskAssessment from "../../models/RiskAssessment.js";
import { runCompanyChecks } from "./companyChecks.js";
import { assessRisk } from "../intelligence/engine/assessmentEngine.js";
import { sendPendingReviewAlerts } from "./sendPendingReviewAlerts.js";

export async function assessInternship(
    internshipId,
    { assessedBy = null, signals = {} } = {}
) {
    if (
        typeof internshipId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(internshipId.trim())
    ) {
        throw new Error("Invalid internship ID.");
    }

    await connectDB();

    const internship = await Internship.findById(internshipId.trim());

    if (!internship) {
        throw new Error("Internship not found.");
    }

    const company = await Company.findById(internship.companyId);

    if (!company) {
        throw new Error("Associated company not found.");
    }

    const companyChecks = await runCompanyChecks(company);

    const requiresManualReview =
        companyChecks.some((check) => check.status === "failed") ||
        signals.requiresManualReview === true;

    const riskResult = assessRisk({
        internship,
        company,
        companyChecks,
        signals: {
            requiresManualReview,
        },
    });

    const session = await mongoose.startSession();

    let verificationRecords = [];
    let riskAssessment;

    try {
        await session.withTransaction(async () => {
            verificationRecords = await VerificationRecord.insertMany(
                companyChecks.map((check) => ({
                    internshipId: internship._id,
                    companyId: company._id,
                    checkType: check.checkType,
                    status: check.status,
                    method: "automated",
                    evidence: check.evidence,
                    notes: check.notes,
                    checkedAt: check.checkedAt,
                    reviewerId: null,
                })),
                { session }
            );

            const evidenceRefs = verificationRecords.map((record) => ({
                sourceType: "verification",
                sourceId: record._id,
            }));

            [riskAssessment] = await RiskAssessment.create(
                [
                    {
                        internshipId: internship._id,
                        companyId: company._id,
                        score: riskResult.score,
                        severity: riskResult.severity,
                        decision: riskResult.decision,
                        triggeredRules: riskResult.triggeredRules,
                        reasons: riskResult.reasons,
                        evidenceRefs,
                        status: riskResult.status,
                        ruleSetVersion: riskResult.ruleSetVersion,
                        assessedBy,
                        assessedAt: new Date(),
                    },
                ],
                { session }
            );

            await RiskAssessment.updateMany(
                {
                    internshipId: internship._id,
                    _id: { $ne: riskAssessment._id },
                    status: {
                        $in: ["pending", "completed", "needs_review"],
                    },
                },
                {
                    $set: {
                        status: "superseded",
                    },
                },
                { session }
            );

            const nextInternshipStatus =
                riskResult.decision === "approved"
                    ? "active"
                    : riskResult.decision === "rejected"
                        ? "rejected"
                        : "pending";

            await Internship.updateOne(
                {
                    _id: internship._id,
                    status: "pending",
                },
                {
                    $set: {
                        status: nextInternshipStatus,
                    },
                },
                { session }
            );
        });
    } finally {
        await session.endSession();
    }

    if (riskAssessment.decision === "needs_review") {
        await sendPendingReviewAlerts({
            internship,
            assessment: riskAssessment,
            verificationChecks: companyChecks,
        }).catch((error) => {
            console.error(
                "Unable to send pending-review alerts:",
                error
            );
        });
    }

    return {
        internshipId: internship._id,
        companyId: company._id,
        assessment: {
            id: riskAssessment._id,
            score: riskAssessment.score,
            severity: riskAssessment.severity,
            decision: riskAssessment.decision,
            status: riskAssessment.status,
            reasons: riskAssessment.reasons,
            triggeredRules: riskAssessment.triggeredRules,
            ruleSetVersion: riskAssessment.ruleSetVersion,
            assessedAt: riskAssessment.assessedAt,
        },
        verificationChecks: verificationRecords.map((record) => ({
            id: record._id,
            checkType: record.checkType,
            status: record.status,
            method: record.method,
            notes: record.notes,
            evidence: record.evidence,
            checkedAt: record.checkedAt,
        })),
    };
}