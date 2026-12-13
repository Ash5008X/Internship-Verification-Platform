import { RISK_RULES } from "../policy/rules.js";
import { analyzePaymentContext } from "../nlp/contextAnalyzer.js";
import { classifyText } from "../nlp/textClassifier.js";
import { getWordCount } from "../nlp/tokenizer.js";

function createFinding(rule, observed, evidence = []) {
    return {
        ruleId: rule.id,
        description: rule.description,
        weight: rule.weight,
        observed: String(observed).slice(0, 1000),
        evidence,
    };
}

export function analyzeInternship(context) {
    const { internship, listingText } = context;
    const findings = [];
    const observations = [];

    const description = internship.description || "";

    const paymentAnalysis = analyzePaymentContext(listingText);

    if (paymentAnalysis.applicationFee.detected) {
        const mention = paymentAnalysis.applicationFee.positiveMentions[0];

        findings.push(
            createFinding(
                RISK_RULES.APPLICATION_FEE,
                `Application fee requirement detected: ${mention.sentence}`,
                [mention.sentence]
            )
        );
    }

    if (paymentAnalysis.upfrontPayment.detected) {
        const mention = paymentAnalysis.upfrontPayment.positiveMentions[0];

        findings.push(
            createFinding(
                RISK_RULES.UPFRONT_PAYMENT,
                `Upfront payment requirement detected: ${mention.sentence}`,
                [mention.sentence]
            )
        );
    }

    if (paymentAnalysis.ambiguous) {
        observations.push({
            type: "ambiguous_payment_language",
            description: "Payment-related language was found, but a clear payment requirement could not be established.",
        });
    }

    if (paymentAnalysis.hasOnlyNegatedPayment) {
        observations.push({
            type: "negated_payment_language",
            description: "The listing contains payment-related language that appears to explicitly deny a payment requirement.",
        });
    }

    const wordCount = getWordCount(description);

    const vaguePatterns = [
        /earn money from home/i,
        /no skills required/i,
        /guaranteed income/i,
        /easy work/i,
        /limited seats apply now/i,
    ];

    const vagueMatches = vaguePatterns
        .filter((pattern) => pattern.test(description))
        .map((pattern) => pattern.source);

    if (description.trim().length < 120 || vagueMatches.length > 0) {
        findings.push(
            createFinding(
                RISK_RULES.VAGUE_DESCRIPTION,
                `Description has ${description.trim().length} characters and ${wordCount} words. Vague patterns: ${vagueMatches.join(", ") || "none"}.`
            )
        );
    }

    const stipend = internship.stipend || {};

    if (
        Number(stipend.amount) >= 100000 &&
        stipend.currency === "INR" &&
        stipend.period === "monthly"
    ) {
        findings.push(
            createFinding(
                RISK_RULES.UNREALISTIC_STIPEND,
                `Advertised stipend: ${stipend.amount} INR per month. Requires review.`
            )
        );
    }

    const missingFields = [];

    if (!internship.title) missingFields.push("title");
    if (!internship.category) missingFields.push("category");
    if (!description.trim()) missingFields.push("description");
    if (!internship.duration?.value) missingFields.push("duration");

    if (
        !internship.workMode ||
        internship.workMode === "unspecified"
    ) {
        missingFields.push("work mode");
    }

    if (missingFields.length > 0) {
        findings.push(
            createFinding(
                RISK_RULES.INCOMPLETE_LISTING,
                `Missing information: ${missingFields.join(", ")}`
            )
        );
    }

    const languageClassification = classifyText(listingText);

    if (languageClassification.suspiciousLanguageDetected) {
        observations.push({
            type: "suspicious_language",
            description: "The listing contains language patterns commonly associated with suspicious recruitment claims.",
            classification: languageClassification,
        });
    }

    return {
        findings,
        observations,
        paymentAnalysis,
        languageClassification,
    };
}