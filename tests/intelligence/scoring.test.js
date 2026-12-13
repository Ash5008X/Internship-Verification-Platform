import test from "node:test";
import assert from "node:assert/strict";
import { calculateScore, calculateSeverity } from "../../src/lib/intelligence/policy/scoreCalculator.js";
import { RISK_RULES, RISK_THRESHOLDS, RULE_SET_VERSION } from "../../src/lib/intelligence/policy/rules.js";
import { makeDecision } from "../../src/lib/intelligence/engine/decisionEngine.js";

const finding = (ruleId) => ({ ruleId, observed: `Test evidence for ${ruleId}` });

test("preserves the existing rule weights and version", () => {
    assert.equal(RISK_RULES.APPLICATION_FEE.weight, 35);
    assert.equal(RISK_RULES.UPFRONT_PAYMENT.weight, 35);
    assert.equal(RISK_RULES.PERSONAL_EMAIL.weight, 10);
    assert.equal(RULE_SET_VERSION, "1.0.0");
});

test("calculates an empty assessment as zero and low severity", () => {
    const result = calculateScore([]);
    assert.equal(result.score, 0);
    assert.equal(result.severity, "low");
    assert.deepEqual(result.triggeredRules, []);
});

test("adds rule weights and calculates severity", () => {
    const result = calculateScore([
        finding("PERSONAL_EMAIL"),
        finding("SUSPICIOUS_APPLICATION_URL"),
    ]);
    assert.equal(result.score, 22);
    assert.equal(result.severity, "medium");
});

test("deduplicates repeated findings for the same rule", () => {
    const result = calculateScore([
        finding("PERSONAL_EMAIL"),
        finding("PERSONAL_EMAIL"),
    ]);
    assert.equal(result.score, 10);
    assert.equal(result.triggeredRules.length, 1);
});

test("ignores unknown rule IDs", () => {
    const result = calculateScore([finding("UNKNOWN_RULE")]);
    assert.equal(result.score, 0);
    assert.equal(result.triggeredRules.length, 0);
});

test("caps score at 100 while retaining raw score", () => {
    const result = calculateScore([
        finding("APPLICATION_FEE"),
        finding("UPFRONT_PAYMENT"),
        finding("PERSONAL_EMAIL"),
        finding("WEBSITE_DOMAIN_MISMATCH"),
        finding("UNREALISTIC_STIPEND"),
    ]);
    assert.equal(result.rawScore, 112);
    assert.equal(result.score, 100);
});

test("maps threshold boundaries to the expected severities", () => {
    assert.equal(calculateSeverity(19), "low");
    assert.equal(calculateSeverity(20), "medium");
    assert.equal(calculateSeverity(44), "medium");
    assert.equal(calculateSeverity(45), "high");
    assert.equal(calculateSeverity(74), "high");
    assert.equal(calculateSeverity(75), "critical");
    assert.equal(calculateSeverity(100), "critical");
});

test("rejects a confirmed hard-stop payment rule", () => {
    const result = makeDecision({
        score: 35,
        triggeredRules: [{ ruleId: "UPFRONT_PAYMENT" }],
    });
    assert.equal(result.decision, "rejected");
});

test("returns needs_review at score 20 without a hard stop", () => {
    const result = makeDecision({ score: 20 });
    assert.equal(result.decision, "needs_review");
});

test("returns rejected at score 45 without a hard stop", () => {
    const result = makeDecision({ score: 45 });
    assert.equal(result.decision, "rejected");
});

test("requires review when company verification failed", () => {
    const result = makeDecision({
        score: 0,
        requiresManualReview: true,
    });
    assert.equal(result.decision, "needs_review");
});

test("keeps the configured threshold ranges intact", () => {
    assert.deepEqual(
        Object.values(RISK_THRESHOLDS).map(({ min, max }) => [min, max]),
        [[0, 19], [20, 44], [45, 74], [75, 100]]
    );
});
