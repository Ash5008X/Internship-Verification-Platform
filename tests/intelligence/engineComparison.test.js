
import test from "node:test";
import assert from "node:assert/strict";

import { assessRisk } from "../../src/lib/intelligence/engine/assessmentEngine.js";
import {
    makeContext,
    ruleIds,
} from "./fixtures/assessmentFixtures.js";

const scenarios = [
    {
        name: "Clean legitimate internship",
        expected: {
            score: 0,
            severity: "low",
            decision: "approved",
            rules: [],
        },
    },
    {
        name: "Mandatory application fee",
        internship: {
            description: `
                Applicants must pay a mandatory application registration fee
                of ₹500 before their application can be processed.
                The role involves JavaScript and React development.
            `,
        },
        expected: {
            score: 35,
            severity: "medium",
            decision: "rejected",
            rules: ["APPLICATION_FEE"],
        },
    },
    {
        name: "Mandatory upfront security deposit",
        internship: {
            description: `
                Selected candidates must pay a mandatory refundable
                security deposit of ₹1,000 before joining.
                The role involves JavaScript and React development.
            `,
        },
        expected: {
            score: 35,
            severity: "medium",
            decision: "rejected",
            rules: ["UPFRONT_PAYMENT"],
        },
    },
    {
        name: "Application fee and upfront deposit",
        internship: {
            description: `
                Applicants must pay a non-refundable application
                registration fee of ₹500. Selected candidates must
                additionally pay a mandatory security deposit of ₹1,000.
                The role involves JavaScript and React development.
            `,
        },
        expected: {
            score: 70,
            severity: "high",
            decision: "rejected",
            rules: ["APPLICATION_FEE", "UPFRONT_PAYMENT"],
        },
    },
    {
        name: "Explicitly waived applicant payments",
        internship: {
            description: `
                We are hiring a frontend developer intern for a three-month
                remote internship. Candidates will build responsive interfaces
                using JavaScript and React and integrate REST APIs with the
                development team. There is absolutely no application fee,
                registration fee, processing fee or security deposit.
                Applicants are not required to make any payment at any stage.
                All applications are free.
            `,
        },
        expected: {
            score: 0,
            severity: "low",
            decision: "approved",
            rules: [],
        },
    },
    {
        name: "Personal recruiter email",
        company: {
            contactEmail: "recruitment@gmail.com",
        },
        expected: {
            score: 10,
            severity: "low",
            decision: "approved",
            rules: ["PERSONAL_EMAIL"],
        },
    },
    {
        name: "Company website missing",
        company: {
            website: null,
        },
        expected: {
            score: 8,
            severity: "low",
            decision: "approved",
            rules: ["NO_COMPANY_WEBSITE"],
        },
    },
    {
        name: "Company website and email domain mismatch",
        company: {
            website: "https://example.in",
            contactEmail: "hr@different-company.com",
        },
        expected: {
            score: 20,
            severity: "medium",
            decision: "needs_review",
            rules: ["WEBSITE_DOMAIN_MISMATCH"],
        },
    },
    {
        name: "Personal email and missing website",
        company: {
            contactEmail: "recruitment@gmail.com",
            website: null,
        },
        expected: {
            score: 18,
            severity: "low",
            decision: "approved",
            rules: ["PERSONAL_EMAIL", "NO_COMPANY_WEBSITE"],
        },
    },
    {
        name: "Insecure HTTP application URL",
        internship: {
            applicationUrl: "http://example.com/apply",
        },
        expected: {
            score: 12,
            severity: "low",
            decision: "approved",
            rules: ["SUSPICIOUS_APPLICATION_URL"],
        },
    },
    {
        name: "Personal email and suspicious application URL",
        company: {
            contactEmail: "recruitment@gmail.com",
        },
        internship: {
            applicationUrl: "http://example.com/apply",
        },
        expected: {
            score: 22,
            severity: "medium",
            decision: "needs_review",
            rules: ["PERSONAL_EMAIL", "SUSPICIOUS_APPLICATION_URL"],
        },
    },
    {
        name: "Vague internship description",
        internship: {
            description: "Easy work from home. Guaranteed income. Apply now.",
        },
        expected: {
            score: 8,
            severity: "low",
            decision: "approved",
            rules: ["VAGUE_DESCRIPTION"],
        },
    },
    {
        name: "Unusually high monthly stipend",
        internship: {
            stipend: {
                amount: 150000,
                currency: "INR",
                period: "monthly",
            },
        },
        expected: {
            score: 12,
            severity: "low",
            decision: "approved",
            rules: ["UNREALISTIC_STIPEND"],
        },
    },
    {
        name: "Missing company details and website",
        company: {
            name: null,
            normalizedName: null,
            website: null,
        },
        expected: {
            score: 16,
            severity: "low",
            decision: "approved",
            rules: [
                "NO_COMPANY_WEBSITE",
                "MISSING_COMPANY_DETAILS",
            ],
        },
    },
];

for (const scenario of scenarios) {
    test(scenario.name, () => {
        const result = assessRisk(
            makeContext({
                internship: scenario.internship,
                company: scenario.company,
                companyChecks: scenario.companyChecks,
                signals: scenario.signals,
            })
        );

        assert.equal(
            result.score,
            scenario.expected.score,
            "Risk score"
        );

        assert.equal(
            result.severity,
            scenario.expected.severity,
            "Risk severity"
        );

        assert.equal(
            result.decision,
            scenario.expected.decision,
            "Final decision"
        );

        assert.deepEqual(
            ruleIds(result),
            [...scenario.expected.rules].sort(),
            "Triggered rules"
        );
    });
}
