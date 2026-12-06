export function formatStipend(stipend) {
  if (!stipend) return "Stipend not specified";
  if (stipend.period === "unpaid") return "Unpaid";
  if (stipend.amount === null || stipend.amount === undefined) {
    return "Stipend not disclosed";
  }

  const amount = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(stipend.amount);

  const periodLabels = {
    hourly: "/hour",
    weekly: "/week",
    monthly: "/month",
    total: " total",
  };

  return `₹${amount}${periodLabels[stipend.period] || ""}`;
}

export function formatDuration(duration) {
  if (!duration?.value || !duration?.unit) {
    return "Duration not specified";
  }

  const unit = duration.unit;
  return `${duration.value} ${unit.replace(/s$/, "")}${duration.value > 1 ? "s" : ""}`;
}

export function formatLocation(location) {
  if (!location) return "Location not specified";

  const parts = [location.city, location.state, location.country].filter(Boolean);
  return parts.length ? parts.join(", ") : "Location not specified";
}

function uniqueSkills(skills = []) {
  const seen = new Set();
  return skills
    .filter((skill) => typeof skill === "string" && skill.trim())
    .map((skill) => skill.trim())
    .filter((skill) => {
      const key = skill.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function calculateSkillMatch(requiredSkills = [], userSkills = []) {
  const allRecruiterSkills = uniqueSkills(requiredSkills);
  if (!allRecruiterSkills.length) {
    return { percentage: null, matchedSkills: [], missingSkills: [], totalSkills: 0 };
  }

  const candidateSkillSet = new Set(
    uniqueSkills(userSkills).map((skill) => skill.toLowerCase())
  );

  const matchedSkills = allRecruiterSkills.filter((skill) =>
    candidateSkillSet.has(skill.toLowerCase())
  );
  const missingSkills = allRecruiterSkills.filter((skill) =>
    !candidateSkillSet.has(skill.toLowerCase())
  );

  return {
    percentage: Math.round((matchedSkills.length / allRecruiterSkills.length) * 100),
    matchedSkills,
    missingSkills,
    totalSkills: allRecruiterSkills.length,
  };
}

export function adaptInternship(internship, userSkills = [], bookmarkedIds = []) {
  const company = internship.company || {};
  const risk = internship.riskAssessment;
  const eligibility = internship.eligibility || {};
  const id = internship._id?.toString();

  const recruiterSkills = uniqueSkills([
    ...(internship.requiredSkills || []),
    ...(internship.preferredSkills || []),
  ]);
  const skillMatch = calculateSkillMatch(recruiterSkills, userSkills);

  return {
    id,
    role: internship.title,
    company: company.name || "Unknown Company",
    companyLogoUrl: company.logoUrl || null,
    companyDomain: company.domain || company.website || "",
    initials: (company.name || "IC")
      .split(/\s+/)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),

    category: internship.category || "",
    location: formatLocation(internship.location),
    workMode: internship.workMode || "unspecified",
    duration: formatDuration(internship.duration),
    stipend: formatStipend(internship.stipend),

    matchPercentage: skillMatch.percentage,
    matchedSkills: skillMatch.matchedSkills,
    missingSkills: skillMatch.missingSkills,
    totalRecruiterSkills: skillMatch.totalSkills,

    riskLevel: risk?.severity || null,
    riskScore: risk?.score ?? null,

    skills: internship.requiredSkills || [],
    preferredSkills: internship.preferredSkills || [],
    eligibility: {
      degrees: eligibility.degrees || [],
      graduationYears: eligibility.graduationYears || [],
      minimumExperienceMonths: eligibility.minimumExperienceMonths ?? null,
      otherRequirements: eligibility.otherRequirements || "",
    },
    description: internship.description || "",
    workItems: [],

    applicationDeadline: internship.applicationDeadline,
    applicationType:
      internship.applicationMethod === "internal" ? "Easy Apply" : "External Apply",
    applicationUrl: internship.applicationUrl || null,

    verification: {
      status: company.identityStatus || "unverified",
    },

    isBookmarked: bookmarkedIds.includes(id),
    postedTime: internship.createdAt
      ? new Date(internship.createdAt).toLocaleDateString("en-IN")
      : "Recently",

    applicantsCount: Number.isFinite(internship.applicantsCount)
      ? internship.applicantsCount
      : 0,
  };
}

export function adaptInternships(
  internships = [],
  userSkills = [],
  bookmarkedIds = []
) {
  return internships.map((internship) =>
    adaptInternship(internship, userSkills, bookmarkedIds)
  );
}
