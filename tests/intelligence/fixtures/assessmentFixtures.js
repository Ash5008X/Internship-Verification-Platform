export const BASE_INTERNSHIP = {
    title: "Frontend Developer Intern",
    category: "Engineering",
    description: `
        We are looking for a motivated frontend developer intern.
        Candidates will develop responsive web applications using
        JavaScript, React, HTML and CSS. Interns will collaborate
        with experienced developers, integrate REST APIs, fix bugs
        and participate in code reviews. The internship provides
        practical experience working on real-world software projects.
        Candidates should have basic programming knowledge and be
        willing to learn modern frontend development practices.
    `,
    stipend: {
        amount: 15000,
        currency: "INR",
        period: "monthly",
    },
    duration: {
        value: 3,
        unit: "months",
    },
    workMode: "remote",
    applicationUrl: "https://example.com/apply",
    applicationMethod: "Online application",
    eligibility: "B.Tech, BCA and MCA students",
};

export const BASE_COMPANY = {
    name: "Example Technologies",
    normalizedName: "example technologies",
    website: "https://example.in",
    contactEmail: "hr@example.in",
    description: "Software development company",
    industry: "Technology",
    headquarters: "India",
};

export function makeContext(overrides = {}) {
    return {
        internship: {
            ...structuredClone(BASE_INTERNSHIP),
            ...(overrides.internship || {}),
        },
        company: {
            ...structuredClone(BASE_COMPANY),
            ...(overrides.company || {}),
        },
        companyChecks: overrides.companyChecks || [],
        signals: overrides.signals || {},
    };
}

export function ruleIds(result) {
    return result.triggeredRules.map((rule) => rule.ruleId).sort();
}

export function assertAssessment(assert, result, expected) {
    assert.equal(result.score, expected.score, "risk score");
    assert.equal(result.severity, expected.severity, "severity");
    assert.equal(result.decision, expected.decision, "decision");
    assert.deepEqual(ruleIds(result), [...expected.rules].sort(), "triggered rules");
}
