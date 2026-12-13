
import { splitIntoSentences } from "../utils/textNormalizer.js";
import { isNegatedContext } from "./negationDetector.js";

const PAYMENT_PATTERNS = {
    applicationFee: [
        /\bapplication fee\b/gi,
        /\bregistration fee\b/gi,
        /\bprocessing fee\b/gi,
        /\bfee to apply\b/gi,
        /\bpay to apply\b/gi,
        /\bpay(?:ment)? required (?:before|for) application\b/gi,
    ],

    upfrontPayment: [
        /\bupfront payment\b/gi,
        /\badvance payment\b/gi,
        /\bsecurity deposit\b/gi,
        /\btraining fee\b/gi,
        /\bpay (?:an? )?(?:advance|deposit)\b/gi,
        /\bpayment required before (?:joining|starting|selection)\b/gi,
        /\bpay before (?:joining|starting|selection)\b/gi,
    ],
};

function findPatternMatches(sentence, patterns) {
    const matches = [];

    for (const pattern of patterns) {
        pattern.lastIndex = 0;

        let match;

        while ((match = pattern.exec(sentence)) !== null) {
            matches.push({
                phrase: match[0],
                start: match.index,
                end: match.index + match[0].length,
            });

            if (!pattern.global) break;
        }
    }

    return matches;
}

function analyzeCategory(sentences, patterns) {
    const mentions = [];

    for (const sentence of sentences) {
        const matches = findPatternMatches(sentence, patterns);

        for (const match of matches) {
            const negated = isNegatedContext(
                sentence,
                match.start,
                match.end
            );

            mentions.push({
                phrase: match.phrase,
                sentence,
                negated,
                status: negated ? "negated" : "positive",
            });
        }
    }

    const positive = mentions.filter((item) => !item.negated);
    const negated = mentions.filter((item) => item.negated);

    return {
        detected: positive.length > 0,
        positiveMentions: positive,
        negatedMentions: negated,
        mentions,
    };
}

export function analyzePaymentContext(text = "") {
    // Treat line breaks as formatting rather than sentence boundaries.
    // This preserves negation across wrapped payment lists.
    const normalizedText = String(text).replace(/\s*\n+\s*/g, " ");
    const sentences = splitIntoSentences(normalizedText);

    const applicationFee = analyzeCategory(
        sentences,
        PAYMENT_PATTERNS.applicationFee
    );

    const upfrontPayment = analyzeCategory(
        sentences,
        PAYMENT_PATTERNS.upfrontPayment
    );

    const containsPaymentLanguage =
        /\b(fee|payment|deposit|pay|paid|charge|cost)\b/i.test(text);

    const hasPositivePayment =
        applicationFee.detected || upfrontPayment.detected;

    const genericNegatedPayment = sentences.some((sentence) =>
        /\b(?:no|not|never|without)\b.{0,40}\b(?:fee|payment|deposit)\b/i.test(sentence) ||
        /\b(?:fee|payment|deposit)\b.{0,40}\b(?:not required|not charged|waived|free)\b/i.test(sentence)
    );

    const hasOnlyNegatedPayment =
        !hasPositivePayment &&
        (
            applicationFee.negatedMentions.length > 0 ||
            upfrontPayment.negatedMentions.length > 0 ||
            genericNegatedPayment
        );

    return {
        applicationFee,
        upfrontPayment,
        containsPaymentLanguage,
        hasPositivePayment,
        hasOnlyNegatedPayment,
        ambiguous:
            containsPaymentLanguage &&
            !hasPositivePayment &&
            !hasOnlyNegatedPayment,
    };
}

export function analyzeSentenceContext(text = "") {
    return splitIntoSentences(text).map((sentence) => ({
        sentence,
        wordCount: sentence.split(/\s+/).filter(Boolean).length,
        containsPaymentLanguage:
            /\b(fee|payment|deposit|pay|paid|charge|cost)\b/i.test(sentence),
        containsUrgency:
            /\b(urgent|immediately|limited seats|apply now|last chance)\b/i.test(sentence),
    }));
}
