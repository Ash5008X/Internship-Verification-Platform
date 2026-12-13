const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;

const URL_REGEX = /\bhttps?:\/\/[^\s<>"')]+/gi;

const AMOUNT_REGEX =
    /(?:₹|rs\.?|inr)\s?[\d,]+(?:\.\d{1,2})?|\b[\d,]+(?:\.\d{1,2})?\s?(?:inr|rupees|rs\.?)\b/gi;

const DOMAIN_REGEX =
    /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|in|org|net|edu|co|io|ai|tech|info|biz)\b/gi;

export function extractEmails(text = "") {
    return [...new Set(String(text).match(EMAIL_REGEX) || [])]
        .map((email) => email.toLowerCase());
}

export function extractUrls(text = "") {
    return [...new Set(String(text).match(URL_REGEX) || [])]
        .map((url) => url.replace(/[.,!?;:]+$/, ""));
}

export function extractDomains(text = "") {
    return [...new Set(String(text).match(DOMAIN_REGEX) || [])]
        .map((domain) => domain.toLowerCase());
}

export function extractAmounts(text = "") {
    return String(text).match(AMOUNT_REGEX) || [];
}

export function extractEntities(text = "") {
    return {
        emails: extractEmails(text),
        urls: extractUrls(text),
        domains: extractDomains(text),
        amounts: extractAmounts(text),
    };
}