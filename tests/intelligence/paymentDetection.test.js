import test from "node:test";
import assert from "node:assert/strict";
import { analyzePaymentContext } from "../../src/lib/intelligence/nlp/contextAnalyzer.js";

test("detects an explicit application registration fee", () => {
    const result = analyzePaymentContext(
        "Applicants must pay a non-refundable application registration fee of ₹500."
    );

    assert.equal(result.applicationFee.detected, true);
    assert.equal(result.upfrontPayment.detected, false);
    assert.equal(result.ambiguous, false);
});

test("detects a mandatory security deposit as upfront payment", () => {
    const result = analyzePaymentContext(
        "Selected candidates must pay a mandatory security deposit of ₹1,000 before joining."
    );

    assert.equal(result.applicationFee.detected, false);
    assert.equal(result.upfrontPayment.detected, true);
});

test("detects both payment rules in one listing", () => {
    const result = analyzePaymentContext(
        "Applicants must pay an application registration fee. Selected candidates must pay a security deposit before joining."
    );

    assert.equal(result.applicationFee.detected, true);
    assert.equal(result.upfrontPayment.detected, true);
});

test("ignores payment phrases explicitly denied in one sentence", () => {
    const result = analyzePaymentContext(
        "There is absolutely no application fee, registration fee, processing fee or security deposit. Applicants are not required to make any payment."
    );

    assert.equal(result.applicationFee.detected, false);
    assert.equal(result.upfrontPayment.detected, false);
    assert.equal(result.hasOnlyNegatedPayment, true);
    assert.equal(result.ambiguous, false);
});

test("does not let a denied application fee hide a mandatory security deposit in the next clause", () => {
    const result = analyzePaymentContext(
        "There is no application fee or registration fee. However, selected candidates must pay a mandatory refundable security deposit before joining."
    );

    assert.equal(result.applicationFee.detected, false);
    assert.equal(result.upfrontPayment.detected, true);
});

test("treats unclear payment language as ambiguous instead of positive proof", () => {
    const result = analyzePaymentContext(
        "Payment information will be shared with shortlisted candidates."
    );

    assert.equal(result.hasPositivePayment, false);
    assert.equal(result.ambiguous, true);
});

test("does not classify ordinary stipend language as an applicant payment", () => {
    const result = analyzePaymentContext(
        "The internship offers a monthly stipend of ₹15,000 to selected interns."
    );

    assert.equal(result.hasPositivePayment, false);
    assert.equal(result.ambiguous, false);
});
