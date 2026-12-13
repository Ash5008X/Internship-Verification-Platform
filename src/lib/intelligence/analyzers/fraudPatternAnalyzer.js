import { RISK_RULES } from "../policy/rules.js";
import { classifyText } from "../nlp/textClassifier.js";

const SHORTENER_DOMAINS = new Set([
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "cutt.ly",
    "rb.gy",
]);

function isIpAddress(hostname) {
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

export function inspectApplicationUrl(value) {
    if (!value) {
        return {
            suspicious: false,
            reason: null,
        };
    }

    try {
        const url = new URL(value);
        const hostname = url.hostname.toLowerCase();

        const isShortened = [...SHORTENER_DOMAINS].some(
            (domain) =>
                hostname === domain ||
                hostname.endsWith(`.${domain}`)
        );

        if (url.protocol !== "https:") {
            return {
                suspicious: true,
                reason: "Application URL does not use HTTPS.",
            };
        }

        if (isShortened) {
            return {
                suspicious: true,
                reason: "Application URL uses a known URL shortener.",
            };
        }

        if (isIpAddress(hostname)) {
            return {
                suspicious: true,
                reason: "Application URL uses a direct IP address.",
            };
        }

        return {
            suspicious: false,
            reason: null,
        };
    } catch {
        return {
            suspicious: true,
            reason: "Application URL is invalid or could not be parsed.",
        };
    }
}

export function analyzeFraudPatterns(context) {
    const { internship, listingText } = context;
    const findings = [];
    const observations = [];

    const urlResult = inspectApplicationUrl(internship.applicationUrl);

    if (urlResult.suspicious) {
        findings.push({
            ruleId: RISK_RULES.SUSPICIOUS_APPLICATION_URL.id,
            description: RISK_RULES.SUSPICIOUS_APPLICATION_URL.description,
            weight: RISK_RULES.SUSPICIOUS_APPLICATION_URL.weight,
            observed: `${urlResult.reason} URL: ${internship.applicationUrl || "Unavailable"}`,
            evidence: internship.applicationUrl
                ? [internship.applicationUrl]
                : [],
        });
    }

    const classification = classifyText(listingText);

    if (classification.suspiciousLanguageDetected) {
        observations.push({
            type: "fraud_language_patterns",
            description: "Potentially suspicious recruitment language was detected.",
            classification,
        });
    }

    return {
        findings,
        observations,
        urlAnalysis: urlResult,
        languageClassification: classification,
    };
}