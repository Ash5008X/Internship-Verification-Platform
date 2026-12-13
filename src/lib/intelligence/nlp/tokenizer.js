import { normalizeText, splitIntoSentences } from "../utils/textNormalizer.js";

export function tokenize(value = "") {
    const text = normalizeText(value);

    return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
}

export function tokenizeSentences(value = "") {
    return splitIntoSentences(value).map((sentence) => ({
        text: sentence,
        tokens: tokenize(sentence),
    }));
}

export function getWordCount(value = "") {
    return tokenize(value).length;
}

export function getUniqueTokens(value = "") {
    return [...new Set(tokenize(value))];
}