import test from "node:test";
import assert from "node:assert/strict";
import { analyzeFraudPatterns, inspectApplicationUrl } from "../../src/lib/intelligence/analyzers/fraudPatternAnalyzer.js";
import { makeContext, ruleIds } from "./fixtures/assessmentFixtures.js";

test("flags an HTTP application URL", () => {
    const result = analyzeFraudPatterns(makeContext({
        internship: { applicationUrl: "http://192.0.2.1/apply" },
    }));
    assert.ok(ruleIds({ triggeredRules: result.findings }).includes("SUSPICIOUS_APPLICATION_URL"));
});

test("flags a shortened application URL", () => {
    const result = inspectApplicationUrl("https://bit.ly/example");
    assert.equal(result.suspicious, true);
});

test("flags a direct IP address even when HTTPS is used", () => {
    const result = inspectApplicationUrl("https://192.0.2.1/apply");
    assert.equal(result.suspicious, true);
});

test("accepts a normal HTTPS application URL", () => {
    const result = inspectApplicationUrl("https://careers.example.com/apply");
    assert.equal(result.suspicious, false);
});

test("flags malformed application URLs", () => {
    const result = inspectApplicationUrl("not a url");
    assert.equal(result.suspicious, true);
});

test("does not flag a missing application URL by itself", () => {
    const result = inspectApplicationUrl("");
    assert.equal(result.suspicious, false);
});
