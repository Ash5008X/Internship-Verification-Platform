import test from "node:test";
import assert from "node:assert/strict";
import { analyzeInternship } from "../../src/lib/intelligence/analyzers/internshipAnalyzer.js";
import { makeContext, ruleIds } from "./fixtures/assessmentFixtures.js";

function analyze(overrides) {
    return analyzeInternship(makeContext(overrides));
}

test("flags a vague and short internship description", () => {
    const result = analyze({
        internship: {
            description: "Easy work from home. Earn money quickly with no skills required. Limited seats available. Apply now!",
        },
    });
    assert.ok(ruleIds({ triggeredRules: result.findings }).includes("VAGUE_DESCRIPTION"));
});

test("does not flag a detailed legitimate description as vague", () => {
    const result = analyze({});
    assert.equal(result.findings.some((item) => item.ruleId === "VAGUE_DESCRIPTION"), false);
});

test("flags an unusually high monthly INR stipend", () => {
    const result = analyze({
        internship: {
            stipend: { amount: 150000, currency: "INR", period: "monthly" },
        },
    });
    assert.ok(ruleIds({ triggeredRules: result.findings }).includes("UNREALISTIC_STIPEND"));
});

test("does not flag a normal monthly INR stipend", () => {
    const result = analyze({
        internship: {
            stipend: { amount: 15000, currency: "INR", period: "monthly" },
        },
    });
    assert.equal(result.findings.some((item) => item.ruleId === "UNREALISTIC_STIPEND"), false);
});

test("flags missing required listing fields", () => {
    const result = analyze({
        internship: {
            duration: null,
            workMode: "unspecified",
        },
    });
    assert.ok(ruleIds({ triggeredRules: result.findings }).includes("INCOMPLETE_LISTING"));
});

test("does not flag complete listing fields", () => {
    const result = analyze({});
    assert.equal(result.findings.some((item) => item.ruleId === "INCOMPLETE_LISTING"), false);
});
