import {
    RISK_RULES,
    RISK_THRESHOLDS,
    RULE_SET_VERSION,
} from "./rules.js";

const RULE_MAP = new Map(
    Object.values(RISK_RULES).map((rule) => [rule.id, rule])
);

export function calculateScore(findings = []) {
    if (!Array.isArray(findings)) {
        throw new TypeError("Risk findings must be an array.");
    }

    const uniqueFindings = new Map();

    for (const finding of findings) {
        const rule = RULE_MAP.get(finding.ruleId);

        if (!rule) {
            continue;
        }

        if (!uniqueFindings.has(rule.id)) {
            uniqueFindings.set(rule.id, {
                ruleId: rule.id,
                description: rule.description,
                weight: rule.weight,
                observed: String(
                    finding.observed || rule.description
                ).slice(0, 1000),
            });
        }
    }

    const triggeredRules = [...uniqueFindings.values()];

    const rawScore = triggeredRules.reduce(
        (total, rule) => total + rule.weight,
        0
    );

    const score = Math.min(rawScore, 100);

    return {
        score,
        rawScore,
        severity: calculateSeverity(score),
        triggeredRules,
        reasons: [
            ...new Set(
                triggeredRules.map((rule) => rule.description)
            ),
        ],
        ruleSetVersion: RULE_SET_VERSION,
    };
}

export function calculateSeverity(score) {
    const threshold = Object.values(RISK_THRESHOLDS).find(
        (item) => score >= item.min && score <= item.max
    );

    return threshold?.severity || "critical";
}