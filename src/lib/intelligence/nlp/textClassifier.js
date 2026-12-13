const LANGUAGE_PATTERNS = {
    unrealisticPromises: [
        /\bguaranteed income\b/i,
        /\bearn(?:ing)?\s+(?:up to\s+)?(?:₹|rs\.?)?\s*[\d,]+\s*(?:daily|per day|weekly)\b/i,
        /\bget rich quickly\b/i,
        /\bno experience required\b/i,
        /\bno skills required\b/i,
    ],

    urgencyPressure: [
        /\blimited seats\b/i,
        /\bapply immediately\b/i,
        /\bapply now\b/i,
        /\blast chance\b/i,
        /\bact fast\b/i,
        /\bonly a few positions left\b/i,
    ],

    suspiciousPaymentLanguage: [
        /\bregistration fee\b/i,
        /\bapplication fee\b/i,
        /\bsecurity deposit\b/i,
        /\btraining fee\b/i,
        /\bpay to apply\b/i,
    ],

    vagueRecruitmentLanguage: [
        /\beasy work\b/i,
        /\bwork from home and earn\b/i,
        /\bno interview required\b/i,
        /\binstant selection\b/i,
    ],
};

export function classifyText(text = "") {
    const results = {};

    for (const [category, patterns] of Object.entries(LANGUAGE_PATTERNS)) {
        const matches = patterns
            .filter((pattern) => pattern.test(text))
            .map((pattern) => pattern.source);

        results[category] = {
            detected: matches.length > 0,
            matches,
        };
    }

    return {
        ...results,
        suspiciousLanguageDetected: Object.values(results)
            .some((result) => result.detected),
    };
}