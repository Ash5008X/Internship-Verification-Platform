import test from "node:test";
import assert from "node:assert/strict";
import { assessRisk } from "../../src/lib/intelligence/engine/assessmentEngine.js";
import { makeContext, assertAssessment } from "./fixtures/assessmentFixtures.js";

function assess(overrides = {}) {
    return assessRisk(makeContext(overrides));
}

test("approves a clean legitimate internship", () => {
    const result = assess();
    assertAssessment(assert, result, {
        score: 0,
        severity: "low",
        decision: "approved",
        rules: [],
    });
});

test("rejects a listing requiring both application fee and upfront deposit", () => {
    const result = assess({
        internship: {
            description: `
                We are hiring a frontend developer intern.
                Applicants must pay a non-refundable application registration fee of ₹500. Selected candidates must additionally pay
                a mandatory security deposit of ₹1,000 before joining.
                The role involves JavaScript, React and API integration.
            `,
        },
    });

    assertAssessment(assert, result, {
        score: 70,
        severity: "high",
        decision: "rejected",
        rules: ["APPLICATION_FEE", "UPFRONT_PAYMENT"],
    });
});

test("approves a listing that explicitly says all applicant payments are waived", () => {
    const result = assess({
        internship: {
            description: `
                We are hiring a frontend developer intern for a three-month
                remote internship. Candidates will build responsive interfaces
                using JavaScript and React and integrate REST APIs with the
                development team. There is absolutely no application fee, registration fee, processing fee or security deposit.
                Applicants are not required to make any payment at any stage.
                All applications are free.
            `,
        },
    });

    assertAssessment(assert, result, {
        score: 0,
        severity: "low",
        decision: "approved",
        rules: [],
    });
});

test("rejects a mandatory deposit while ignoring a negated application fee", () => {
    const result = assess({
        internship: {
            description: `
                We are hiring a backend developer intern for a three-month
                remote internship. Candidates should know JavaScript, Node.js,
                Express and MongoDB. There is no application fee or registration
                fee. However, selected candidates must pay a mandatory
                refundable security deposit of ₹1,000 before joining.
                The internship offers a monthly stipend of ₹15,000.
            `,
        },
    });

    assertAssessment(assert, result, {
        score: 35,
        severity: "medium",
        decision: "rejected",
        rules: ["UPFRONT_PAYMENT"],
    });
});

test("combines independent company and URL findings", () => {
    const result = assess({
        company: { contactEmail: "recruitment@gmail.com" },
        internship: { applicationUrl: "http://192.0.2.1/apply" },
    });

    assertAssessment(assert, result, {
        score: 22,
        severity: "medium",
        decision: "needs_review",
        rules: ["PERSONAL_EMAIL", "SUSPICIOUS_APPLICATION_URL"],
    });
});

test("requires review when an automated company check fails", () => {
    const result = assess({
        companyChecks: [
            { checkType: "company_identity", status: "failed" },
        ],
    });

    assert.equal(result.score, 0);
    assert.equal(result.decision, "needs_review");
    assert.equal(result.requiresManualReview, true);
});

test("requires review when payment wording is ambiguous", () => {
    const result = assess({
        internship: {
            description: `
                We are hiring a frontend developer intern. Payment details
                will be shared with shortlisted candidates. The role includes
                JavaScript, React, responsive interface development and API
                integration. The monthly stipend is ₹15,000.
            `,
        },
    });

    assert.equal(result.requiresManualReview, true);
    assert.equal(result.decision, "needs_review");
});
