import { buildAssessmentContext } from "./contextBuilder.js";
import { analyzeInternship } from "../analyzers/internshipAnalyzer.js";
import { analyzeCompany } from "../analyzers/companyAnalyzer.js";
import { analyzeFraudPatterns } from "../analyzers/fraudPatternAnalyzer.js";
import { calculateScore } from "../policy/scoreCalculator.js";
import { makeDecision } from "./decisionEngine.js";

export function assessRisk({
    internship,
    company,
    companyChecks = [],
    signals = {},
}) {
    const context = buildAssessmentContext({
        internship,
        company,
        companyChecks,
    });

    const internshipAnalysis = analyzeInternship(context);
    const companyAnalysis = analyzeCompany(context);
    const fraudAnalysis = analyzeFraudPatterns(context);

    const findings = [
        ...internshipAnalysis.findings,
        ...companyAnalysis.findings,
        ...fraudAnalysis.findings,
    ];

    const scoring = calculateScore(findings);

    const requiresManualReview =
        companyChecks.some((check) => check.status === "failed") ||
        signals.requiresManualReview === true ||
        internshipAnalysis.paymentAnalysis.ambiguous;

    const decisionResult = makeDecision({
        score: scoring.score,
        triggeredRules: scoring.triggeredRules,
        requiresManualReview,
    });

    const observations = [
        ...internshipAnalysis.observations,
        ...companyAnalysis.observations,
        ...fraudAnalysis.observations,
    ];

    return {
        score: scoring.score,
        rawScore: scoring.rawScore,
        severity: scoring.severity,
        decision: decisionResult.decision,
        decisionReason: decisionResult.reason,
        triggeredRules: scoring.triggeredRules,
        reasons: scoring.reasons,
        observations,
        entities: context.entities,
        requiresManualReview,
        status: decisionResult.decision === "needs_review"
            ? "needs_review"
            : "completed",
        ruleSetVersion: scoring.ruleSetVersion,
    };
}