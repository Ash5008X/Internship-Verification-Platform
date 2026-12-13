export function normalizeWhitespace(value = "") {
    return String(value)
        .replace(/\u00A0/g, " ")
        .replace(/\r\n?/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

export function normalizeText(value = "") {
    return normalizeWhitespace(value)
        .normalize("NFKC")
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .toLowerCase();
}

export function normalizeForMatching(value = "") {
    return normalizeText(value)
        .replace(/[^\p{L}\p{N}@.:/+-]+/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
}

export function splitIntoSentences(value = "") {
    const text = normalizeWhitespace(value);

    if (!text) return [];

    return text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);
}