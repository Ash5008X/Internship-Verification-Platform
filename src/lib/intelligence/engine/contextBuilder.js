import { normalizeWhitespace } from "../utils/textNormalizer.js";
import { extractEntities } from "../nlp/entityExtractor.js";

export function buildAssessmentContext({
    internship,
    company,
    companyChecks = [],
}) {
    if (!internship || !company) {
        throw new Error(
            "Internship and company information are required."
        );
    }

    const description = normalizeWhitespace(
        internship.description || ""
    );

    const listingText = normalizeWhitespace([
        internship.title,
        description,
        internship.category,
        internship.eligibility,
        internship.applicationMethod,
    ].filter(Boolean).join("\n"));

    const companyText = normalizeWhitespace([
        company.name,
        company.description,
        company.industry,
        company.headquarters,
        company.website,
        company.contactEmail,
    ].filter(Boolean).join("\n"));

    const combinedText = normalizeWhitespace(
        `${listingText}\n${companyText}`
    );

    return {
        internship,
        company,
        companyChecks,
        description,
        listingText,
        companyText,
        combinedText,
        entities: extractEntities(combinedText),
    };
}