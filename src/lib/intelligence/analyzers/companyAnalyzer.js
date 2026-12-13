import { RISK_RULES } from "../policy/rules.js";

const PERSONAL_EMAIL_DOMAINS = new Set([
    "gmail.com",
    "yahoo.com",
    "outlook.com",
    "hotmail.com",
    "rediffmail.com",
    "icloud.com",
    "proton.me",
    "protonmail.com",
]);

export function normalizeDomain(value) {
    if (!value) return null;

    try {
        const url = value.includes("://")
            ? value
            : `https://${value}`;

        return new URL(url).hostname
            .toLowerCase()
            .replace(/^www\./, "");
    } catch {
        return null;
    }
}

export function getEmailDomain(email) {
    if (!email || !email.includes("@")) return null;

    return email.split("@").pop().toLowerCase().trim();
}

export function isPersonalEmail(email) {
    return PERSONAL_EMAIL_DOMAINS.has(getEmailDomain(email));
}

function createFinding(rule, observed) {
    return {
        ruleId: rule.id,
        description: rule.description,
        weight: rule.weight,
        observed: String(observed).slice(0, 1000),
        evidence: [],
    };
}

export function analyzeCompany(context) {
    const { company } = context;
    const findings = [];
    const observations = [];

    const website = company.website;
    const contactEmail = company.contactEmail;

    if (contactEmail && isPersonalEmail(contactEmail)) {
        findings.push(
            createFinding(
                RISK_RULES.PERSONAL_EMAIL,
                `Recruiter email uses a personal email provider: ${contactEmail}`
            )
        );
    }

    if (!website) {
        findings.push(
            createFinding(
                RISK_RULES.NO_COMPANY_WEBSITE,
                "Company website was not provided."
            )
        );
    }

    const websiteDomain = normalizeDomain(website);
    const emailDomain = getEmailDomain(contactEmail);

    if (website && !websiteDomain) {
        observations.push({
            type: "invalid_company_website",
            description: "The supplied company website could not be parsed as a valid domain.",
        });
    }

    if (
        websiteDomain &&
        emailDomain &&
        !isPersonalEmail(contactEmail) &&
        websiteDomain !== emailDomain &&
        !websiteDomain.endsWith(`.${emailDomain}`) &&
        !emailDomain.endsWith(`.${websiteDomain}`)
    ) {
        findings.push(
            createFinding(
                RISK_RULES.WEBSITE_DOMAIN_MISMATCH,
                `Website domain: ${websiteDomain}; email domain: ${emailDomain}.`
            )
        );
    }

    if (!company.name || !company.normalizedName) {
        findings.push(
            createFinding(
                RISK_RULES.MISSING_COMPANY_DETAILS,
                "Company name or normalized company name is missing."
            )
        );
    }

    return {
        findings,
        observations,
        websiteDomain,
        emailDomain,
    };
}