const NEGATION_WORDS = new Set([
    "no",
    "not",
    "never",
    "without",
    "neither",
    "nor",
    "don't",
    "doesn't",
    "didn't",
    "isn't",
    "aren't",
    "wasn't",
    "weren't",
    "cannot",
    "can't",
    "won't",
    "wouldn't",
    "shouldn't",
    "free",
    "waived",
]);

const NEGATED_SUFFIX_PATTERNS = [
    /\b(?:is|are|was|were|has|have|will be)?\s*not\s+(?:required|needed|charged|collected|applicable)\b/i,
    /\b(?:is|are|was|were)\s+(?:never|not)\s+(?:required|charged|collected)\b/i,
    /\b(?:not|never)\s+(?:required|needed|charged|collected)\b/i,
    /\b(?:is|are|was|were)\s+waived\b/i,
    /\b(?:is|are|was|were)\s+free\b/i,
];


export function isNegatedContext(sentence = "", start = 0, end = start) {
    const text = String(sentence).toLowerCase();

    const prefix = text.slice(0, start);
    const suffix = text.slice(end, Math.min(text.length, end + 80));

    // Find the most recent clause boundary before the target phrase.
    const boundaries = [
        ...prefix.matchAll(/[.!?;]|\b(?:but|however|except|although|yet|unless)\b/gi),
    ];

    const clauseStart = boundaries.length
        ? boundaries[boundaries.length - 1].index +
          boundaries[boundaries.length - 1][0].length
        : 0;

    const currentClause = prefix.slice(clauseStart);

    // Detect negation anywhere before the target in the current clause.
    const hasPrefixNegation =
        /\b(?:no|not|never|without|zero|neither)\b/i.test(currentClause) &&
        !/\bnot\s+only\b/i.test(currentClause);

    // Detect negation immediately after the target phrase.
    const hasSuffixNegation = [
        /\b(?:is|are|was|were|has|have|will be)?\s*not\s+(?:required|needed|charged|collected|applicable)\b/i,
        /\b(?:is|are|was|were)\s+(?:never|not)\s+(?:required|charged|collected)\b/i,
        /\b(?:not|never)\s+(?:required|needed|charged|collected)\b/i,
        /\b(?:is|are|was|were)\s+waived\b/i,
        /\b(?:is|are|was|were)\s+free\b/i,
        /\b(?:waived|free of charge|not charged)\b/i,
    ].some((pattern) => pattern.test(suffix));

    return hasPrefixNegation || hasSuffixNegation;
}


export function analyzeNegation(sentence = "", phrase = "") {
    const text = String(sentence).toLowerCase();
    const target = String(phrase).toLowerCase();

    if (!target) {
        return {
            found: false,
            negated: false,
        };
    }

    const index = text.indexOf(target);

    if (index === -1) {
        return {
            found: false,
            negated: false,
        };
    }

    return {
        found: true,
        negated: isNegatedContext(
            text,
            index,
            index + target.length
        ),
    };
}