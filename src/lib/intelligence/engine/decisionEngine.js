const HARD_STOP_RULES = new Set([
    "APPLICATION_FEE",
    "UPFRONT_PAYMENT",
]);

export function makeDecision({
    score,
    triggeredRules = [],
    requiresManualReview = false,
}) {
    const hasHardStop = triggeredRules.some((rule) =>
        HARD_STOP_RULES.has(rule.ruleId)
    );

    if (hasHardStop) {
        return {
            decision: "rejected",
            reason: "A confirmed application fee or upfront payment requirement was detected.",
        };
    }

    if (score >= 45) {
        return {
            decision: "rejected",
            reason: "The total risk score reached the rejection threshold.",
        };
    }

    if (score >= 20 || requiresManualReview) {
        return {
            decision: "needs_review",
            reason: requiresManualReview
                ? "Additional verification is required."
                : "The total risk score reached the review threshold.",
        };
    }

    return {
        decision: "approved",
        reason: "No rejection or review conditions were triggered.",
    };
}