
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ProfileSection from "@/components/shared/ProfileSection";
import FormField from "@/components/shared/FormField";
import EmailVerification from "@/components/shared/EmailVerification";

const EMPTY_PROFILE = {
    recruiter: {
        name: "",
        email: "",
        jobTitle: "",
        avatarUrl: null,
        isEmailVerified: false,
    },
    company: {
        name: "",
        logoUrl: null,
        website: "",
        description: "",
        industry: "",
        contactEmail: "",
        headquarters: {
            city: "",
            state: "",
            country: "",
        },
        identityStatus: "unverified",
    },
};

const INDUSTRIES = [
    "Information Technology",
    "Software Development",
    "Education",
    "Healthcare",
    "Finance",
    "Marketing",
    "Manufacturing",
    "E-commerce",
    "Other",
];

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
];

function Avatar({ name, imageUrl }) {
    const initials = (name || "Recruiter")
        .split(" ")
        .filter(Boolean)
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

    if (imageUrl) {
        return (
            <img
                src={imageUrl}
                alt="Recruiter profile"
                className="h-24 w-24 rounded-full border border-border object-cover"
            />
        );
    }

    return (
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-rose-soft font-display text-2xl font-bold text-primary">
            {initials}
        </div>
    );
}

function StatusBadge({ status }) {
    const styles = {
        verified: "bg-success/10 text-success border-success/20",
        pending: "bg-amber-500/10 text-amber-600 border-amber-500/20",
        rejected: "bg-red-500/10 text-red-600 border-red-500/20",
        unverified: "bg-surface-alt text-text-muted border-border",
    };

    const labels = {
        verified: "Verified",
        pending: "Verification Pending",
        rejected: "Verification Rejected",
        unverified: "Not Verified",
    };

    return (
        <span
            className={`inline-flex rounded-full border px-3 py-1.5 font-ui text-[11px] font-bold ${
                styles[status] || styles.unverified
            }`}
        >
            {labels[status] || "Not Verified"}
        </span>
    );
}

function UploadButton({ inputRef, uploading, label }) {
    return (
        <>
            <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
            />

            <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                title={label}
                aria-label={label}
                className="absolute -bottom-1 -right-1 flex h-10 w-10 items-center justify-center rounded-full border-2 border-background bg-primary text-white shadow-lg transition hover:scale-105 disabled:opacity-50"
            >
                {uploading ? (
                    <svg
                        className="h-5 w-5 animate-spin"
                        viewBox="0 0 24 24"
                        fill="none"
                    >
                        <circle
                            cx="12"
                            cy="12"
                            r="9"
                            stroke="currentColor"
                            strokeWidth="3"
                            opacity=".25"
                        />
                        <path
                            d="M21 12a9 9 0 0 0-9-9"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                        />
                    </svg>
                ) : (
                    <svg
                        viewBox="0 0 24 24"
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z"
                        />
                    </svg>
                )}
            </button>
        </>
    );
}

export default function RecruiterProfilePage() {
    const [profile, setProfile] = useState(EMPTY_PROFILE);
    const [originalProfile, setOriginalProfile] = useState(EMPTY_PROFILE);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);

    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [uploadingLogo, setUploadingLogo] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const avatarInputRef = useRef(null);
    const logoInputRef = useRef(null);

    const fetchProfile = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await fetch("/api/recruiter/profile", {
                method: "GET",
                cache: "no-store",
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to load your profile."
                );
            }

            const data = {
                recruiter: {
                    ...EMPTY_PROFILE.recruiter,
                    ...result.data.recruiter,
                    isEmailVerified: Boolean(
                        result.data.recruiter?.isEmailVerified
                    ),
                },
                company: {
                    ...EMPTY_PROFILE.company,
                    ...result.data.company,
                    logoUrl: result.data.company?.logoUrl || null,
                    identityStatus:
                        result.data.company?.identityStatus ||
                        (result.data.recruiter?.status === "active"
                            ? "verified"
                            : result.data.recruiter?.status === "pending"
                                ? "pending"
                                : "unverified"),
                    headquarters: {
                        ...EMPTY_PROFILE.company.headquarters,
                        ...result.data.company?.headquarters,
                    },
                },
            };

            setProfile(data);
            setOriginalProfile(data);
        } catch (err) {
            setError(
                err.message ||
                "Something went wrong while loading your profile."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    function updateRecruiter(key, value) {
        setProfile((previous) => ({
            ...previous,
            recruiter: {
                ...previous.recruiter,
                [key]: value,
            },
        }));

        setSuccess("");
    }

    function updateCompany(key, value) {
        setProfile((previous) => ({
            ...previous,
            company: {
                ...previous.company,
                [key]: value,
            },
        }));

        setSuccess("");
    }

    function updateHeadquarters(key, value) {
        setProfile((previous) => ({
            ...previous,
            company: {
                ...previous.company,
                headquarters: {
                    ...previous.company.headquarters,
                    [key]: value,
                },
            },
        }));

        setSuccess("");
    }

    // Upload recruiter profile picture.
    async function handleAvatarUpload(event) {
        const file = event.target.files?.[0];

        if (!file) return;

        event.target.value = "";

        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            setError("Only JPG, PNG and WebP images are allowed.");
            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            setError("Profile picture must be smaller than 2 MB.");
            return;
        }

        setUploadingAvatar(true);
        setError("");
        setSuccess("");

        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch("/api/profile/avatar", {
                method: "POST",
                body: formData,
            });

            const result = await response.json();

            if (!response.ok || !result.success || !result.data?.avatarUrl) {
                throw new Error(
                    result.message || "Unable to upload profile picture."
                );
            }

            const avatarUrl = result.data.avatarUrl;

            setProfile((previous) => ({
                ...previous,
                recruiter: {
                    ...previous.recruiter,
                    avatarUrl,
                },
            }));

            setOriginalProfile((previous) => ({
                ...previous,
                recruiter: {
                    ...previous.recruiter,
                    avatarUrl,
                },
            }));

            setSuccess("Profile picture updated successfully.");
        } catch (err) {
            setError(
                err.message || "Something went wrong while uploading your picture."
            );
        } finally {
            setUploadingAvatar(false);
        }
    }

    // Upload company logo.
    async function handleLogoUpload(event) {
        const file = event.target.files?.[0];

        if (!file) return;

        event.target.value = "";

        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            setError("Only JPG, PNG and WebP images are allowed.");
            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            setError("Company logo must be smaller than 2 MB.");
            return;
        }

        setUploadingLogo(true);
        setError("");
        setSuccess("");

        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch(
                "/api/recruiter/company/avatar",
                {
                    method: "POST",
                    body: formData,
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success || !result.data?.logoUrl) {
                throw new Error(
                    result.message || "Unable to upload company logo."
                );
            }

            const logoUrl = result.data.logoUrl;

            setProfile((previous) => ({
                ...previous,
                company: {
                    ...previous.company,
                    logoUrl,
                },
            }));

            setOriginalProfile((previous) => ({
                ...previous,
                company: {
                    ...previous.company,
                    logoUrl,
                },
            }));

            setSuccess("Company logo updated successfully.");
        } catch (err) {
            setError(
                err.message || "Something went wrong while uploading the company logo."
            );
        } finally {
            setUploadingLogo(false);
        }
    }

    function cancelEditing() {
        setProfile(originalProfile);
        setEditing(false);
        setError("");
        setSuccess("");
    }

    async function saveProfile(event) {
        event?.preventDefault();

        if (saving || uploadingAvatar || uploadingLogo) return;

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const response = await fetch("/api/recruiter/profile", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(profile),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to save profile changes."
                );
            }

            const updated = {
                recruiter: {
                    ...EMPTY_PROFILE.recruiter,
                    ...result.data.recruiter,
                    isEmailVerified: Boolean(
                        result.data.recruiter?.isEmailVerified
                    ),
                    avatarUrl:
                        result.data.recruiter?.avatarUrl ||
                        profile.recruiter.avatarUrl,
                },
                company: {
                    ...EMPTY_PROFILE.company,
                    ...result.data.company,
                    logoUrl:
                        result.data.company?.logoUrl ||
                        profile.company.logoUrl,
                    identityStatus:
                        result.data.company?.identityStatus ||
                        profile.company.identityStatus,
                    headquarters: {
                        ...EMPTY_PROFILE.company.headquarters,
                        ...result.data.company?.headquarters,
                    },
                },
            };

            setProfile(updated);
            setOriginalProfile(updated);
            setEditing(false);
            setSuccess("Your profile changes have been saved.");
        } catch (err) {
            setError(
                err.message ||
                "Something went wrong while saving your profile."
            );
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-[70vh] bg-background px-4 py-12">
                <div className="mx-auto max-w-[1100px] space-y-6">
                    <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-alt" />
                    <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface" />
                    <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
                </div>
            </div>
        );
    }

    if (error && !profile.recruiter.email) {
        return (
            <div className="min-h-[70vh] bg-background px-4 py-12">
                <div className="mx-auto max-w-[700px] rounded-2xl border border-border bg-surface p-6 text-center">
                    <h2 className="font-display text-xl font-bold text-text">
                        Unable to load profile
                    </h2>

                    <p className="mt-2 text-sm text-text-secondary">
                        {error}
                    </p>

                    <button
                        type="button"
                        onClick={fetchProfile}
                        className="mt-5 rounded-xl bg-primary px-5 py-3 font-ui text-xs font-bold text-white hover:opacity-90"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            <div className="mx-auto max-w-[1100px] space-y-7 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">

                {/* Header */}
                <section>
                    <div className="mb-1 flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-primary" />

                        <span className="font-ui text-xs font-bold uppercase tracking-wider text-text-muted">
                            Recruiter Workspace
                        </span>
                    </div>

                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <h1 className="font-display text-2xl tracking-tight text-text sm:text-3xl">
                                Company Profile
                            </h1>

                            <p className="mt-1 font-ui text-sm text-text-secondary">
                                Manage your recruiter account and company information.
                            </p>
                        </div>

                        {!editing ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setEditing(true);
                                    setSuccess("");
                                    setError("");
                                }}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-ui text-xs font-bold text-white transition-opacity hover:opacity-90"
                            >
                                Edit Profile
                            </button>
                        ) : (
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={cancelEditing}
                                    disabled={saving}
                                    className="rounded-xl border border-border px-4 py-2.5 font-ui text-xs font-bold text-text-secondary hover:bg-surface-alt disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    onClick={saveProfile}
                                    disabled={saving || uploadingAvatar || uploadingLogo}
                                    className="rounded-xl bg-primary px-5 py-2.5 font-ui text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                                >
                                    {saving ? "Saving..." : "Save Changes"}
                                </button>
                            </div>
                        )}
                    </div>
                </section>

                {/* Messages */}
                {error && (
                    <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-600">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-xs font-semibold text-success">
                        {success}
                    </div>
                )}

                {/* Main content. Intentionally NOT a form. */}
                <div className="space-y-7">

                    {/* Company Identity */}
                    <ProfileSection
                        title="Company Identity"
                        description="Your organization's public identity on InternCheck."
                    >
                        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">

                            <div className="relative h-28 w-28 shrink-0">
                                {profile.company.logoUrl ? (
                                    <img
                                        src={profile.company.logoUrl}
                                        alt="Company logo"
                                        className="h-28 w-28 rounded-2xl border border-border bg-white object-contain p-2"
                                    />
                                ) : (
                                    <div className="flex h-28 w-28 items-center justify-center rounded-2xl border border-primary/10 bg-rose-soft font-display text-3xl font-bold text-primary">
                                        {(profile.company.name || "C")
                                            .slice(0, 1)
                                            .toUpperCase()}
                                    </div>
                                )}

                                <UploadButton
                                    inputRef={logoInputRef}
                                    uploading={uploadingLogo}
                                    label="Change company logo"
                                />

                                <input
                                    ref={logoInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={handleLogoUpload}
                                />
                            </div>

                            <div className="min-w-0 flex-1">
                                <h3 className="font-display text-lg font-bold text-text">
                                    {profile.company.name || "Your Company"}
                                </h3>

                                <p className="mt-1 text-xs text-text-muted">
                                    Company logo and verification status
                                </p>

                                <div className="mt-3">
                                    <StatusBadge
                                        status={profile.company.identityStatus}
                                    />
                                </div>

                                <p className="mt-3 text-xs text-text-muted">
                                    JPG, PNG or WebP · Maximum 2 MB
                                </p>
                            </div>
                        </div>
                    </ProfileSection>

                    {/* Recruiter Information */}
                    <ProfileSection
                        title="Recruiter Information"
                        description="Your personal details and professional contact information."
                    >
                        <div className="mb-5 flex items-center gap-4 border-b border-border pb-5">

                            <div className="relative h-24 w-24 shrink-0">
                                <Avatar
                                    name={profile.recruiter.name}
                                    imageUrl={profile.recruiter.avatarUrl}
                                />

                                <UploadButton
                                    inputRef={avatarInputRef}
                                    uploading={uploadingAvatar}
                                    label="Change profile picture"
                                />

                                <input
                                    ref={avatarInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={handleAvatarUpload}
                                />
                            </div>

                            <div>
                                <h3 className="font-ui text-sm font-bold text-text">
                                    {profile.recruiter.name}
                                </h3>

                                <p className="mt-1 text-xs text-text-muted">
                                    {profile.recruiter.jobTitle || "Recruiter"}
                                </p>

                                <p className="mt-2 text-[11px] text-text-muted">
                                    JPG, PNG or WebP · Maximum 2 MB
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                            <FormField
                                label="Full Name"
                                value={profile.recruiter.name}
                                onChange={(event) =>
                                    updateRecruiter("name", event.target.value)
                                }
                                disabled={!editing}
                                required
                            />

                            <div>
                                <FormField
                                    label="Email Address"
                                    value={profile.recruiter.email}
                                    type="email"
                                    disabled
                                />

                                <EmailVerification
                                    email={profile.recruiter.email}
                                    isVerified={profile.recruiter.isEmailVerified}
                                    onVerified={() => {
                                        setProfile((previous) => ({
                                            ...previous,
                                            recruiter: {
                                                ...previous.recruiter,
                                                isEmailVerified: true,
                                            },
                                        }));

                                        setOriginalProfile((previous) => ({
                                            ...previous,
                                            recruiter: {
                                                ...previous.recruiter,
                                                isEmailVerified: true,
                                            },
                                        }));
                                    }}
                                />
                            </div>

                            <FormField
                                label="Job Title"
                                value={profile.recruiter.jobTitle}
                                onChange={(event) =>
                                    updateRecruiter("jobTitle", event.target.value)
                                }
                                disabled={!editing}
                                required
                            />
                        </div>

                        <p className="mt-4 text-xs text-text-muted">
                            Your login email is read-only. Email changes are not supported by the current account API.
                        </p>
                    </ProfileSection>

                    {/* Company Information */}
                    <ProfileSection
                        title="Company Information"
                        description="Information displayed to students viewing your internship listings."
                    >
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                            <FormField
                                label="Company Name"
                                value={profile.company.name}
                                onChange={(event) =>
                                    updateCompany("name", event.target.value)
                                }
                                disabled={!editing}
                                required
                            />

                            <FormField
                                label="Company Website"
                                type="url"
                                value={profile.company.website}
                                onChange={(event) =>
                                    updateCompany("website", event.target.value)
                                }
                                disabled={!editing}
                                placeholder="https://example.com"
                            />

                            <label className="block space-y-2">
                                <span className="font-ui text-xs font-semibold text-text-secondary">
                                    Industry
                                </span>

                                <select
                                    value={profile.company.industry}
                                    onChange={(event) =>
                                        updateCompany("industry", event.target.value)
                                    }
                                    disabled={!editing}
                                    className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-text focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-70"
                                >
                                    <option value="">Select industry</option>

                                    {INDUSTRIES.map((industry) => (
                                        <option key={industry} value={industry}>
                                            {industry}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <FormField
                                label="Careers Contact Email"
                                type="email"
                                value={profile.company.contactEmail}
                                onChange={(event) =>
                                    updateCompany("contactEmail", event.target.value)
                                }
                                disabled={!editing}
                                placeholder="careers@example.com"
                            />
                        </div>

                        <div className="mt-5">
                            <label className="block space-y-2">
                                <span className="font-ui text-xs font-semibold text-text-secondary">
                                    Company Description
                                </span>

                                <textarea
                                    value={profile.company.description}
                                    onChange={(event) =>
                                        updateCompany("description", event.target.value)
                                    }
                                    disabled={!editing}
                                    rows={5}
                                    maxLength={5000}
                                    placeholder="Describe your company, its mission and what it does..."
                                    className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-70"
                                />

                                <span className="block text-right text-[11px] text-text-muted">
                                    {profile.company.description.length}/5000
                                </span>
                            </label>
                        </div>
                    </ProfileSection>

                    {/* Company Headquarters */}
                    <ProfileSection
                        title="Company Headquarters"
                        description="The registered or primary location of your organization."
                    >
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">

                            <FormField
                                label="City"
                                value={profile.company.headquarters.city}
                                onChange={(event) =>
                                    updateHeadquarters("city", event.target.value)
                                }
                                disabled={!editing}
                                placeholder="e.g. New Delhi"
                            />

                            <FormField
                                label="State"
                                value={profile.company.headquarters.state}
                                onChange={(event) =>
                                    updateHeadquarters("state", event.target.value)
                                }
                                disabled={!editing}
                                placeholder="e.g. Delhi"
                            />

                            <FormField
                                label="Country"
                                value={profile.company.headquarters.country}
                                onChange={(event) =>
                                    updateHeadquarters("country", event.target.value)
                                }
                                disabled={!editing}
                                placeholder="e.g. India"
                            />
                        </div>
                    </ProfileSection>

                    {/* Bottom Actions */}
                    {editing && (
                        <div className="flex justify-end gap-3 pb-6">
                            <button
                                type="button"
                                onClick={cancelEditing}
                                disabled={saving}
                                className="rounded-xl border border-border px-5 py-3 font-ui text-xs font-bold text-text-secondary hover:bg-surface-alt disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={saveProfile}
                                disabled={saving || uploadingAvatar || uploadingLogo}
                                className="rounded-xl bg-primary px-6 py-3 font-ui text-xs font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {saving ? "Saving..." : "Save Profile"}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
