import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCompany, normalizeDomain, getEmailDomain, isPersonalEmail } from "../../src/lib/intelligence/analyzers/companyAnalyzer.js";
import { makeContext, ruleIds } from "./fixtures/assessmentFixtures.js";

function analyze(overrides) {
    const context = makeContext(overrides);
    return analyzeCompany(context);
}

test("detects personal email providers", () => {
    const result = analyze({ company: { contactEmail: "testcompany@gmail.com" } });
    assert.ok(ruleIds({ triggeredRules: result.findings }).includes("PERSONAL_EMAIL"));
});

test("does not flag a company-domain email as personal", () => {
    const result = analyze({ company: { contactEmail: "hr@example.in" } });
    assert.equal(result.findings.some((item) => item.ruleId === "PERSONAL_EMAIL"), false);
});

test("detects a missing company website", () => {
    const result = analyze({ company: { website: "" } });
    assert.ok(ruleIds({ triggeredRules: result.findings }).includes("NO_COMPANY_WEBSITE"));
});

test("detects website and company email domain mismatch", () => {
    const result = analyze({
        company: {
            website: "https://testcompany.in",
            contactEmail: "hr@differentcompany.com",
        },
    });
    assert.ok(ruleIds({ triggeredRules: result.findings }).includes("WEBSITE_DOMAIN_MISMATCH"));
});

test("does not flag matching website and email domains", () => {
    const result = analyze({
        company: {
            website: "https://www.example.in",
            contactEmail: "hr@example.in",
        },
    });
    assert.equal(result.findings.some((item) => item.ruleId === "WEBSITE_DOMAIN_MISMATCH"), false);
});

test("detects missing company name or normalized name", () => {
    const result = analyze({ company: { normalizedName: "" } });
    assert.ok(ruleIds({ triggeredRules: result.findings }).includes("MISSING_COMPANY_DETAILS"));
});

test("normalizes website domains", () => {
    assert.equal(normalizeDomain("https://www.Example.in/about"), "example.in");
    assert.equal(normalizeDomain("not a valid url %%"), null);
});

test("extracts email domains and identifies personal email providers", () => {
    assert.equal(getEmailDomain("HR@Example.in"), "example.in");
    assert.equal(isPersonalEmail("person@outlook.com"), true);
    assert.equal(isPersonalEmail("person@example.in"), false);
});
