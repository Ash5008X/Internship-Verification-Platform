"use client";
import { useRouter } from "next/navigation";
import Image from "next/image";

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
        status: "",
    },
    company: {
        name: "",
        logoUrl: null,
        website: "",
        description: "",
        industry: "",
        contactEmail: "",
        headquarters: { city: "", state: "", country: "" },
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

function Avatar({ name, imageUrl }) {
    const initials = (name || "Recruiter")
        .split(" ")
        .filter(Boolean)
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

    return imageUrl ? (
        <Image
            src={imageUrl}
            alt="Recruiter profile"
            width={64}
            height={64}
            unoptimized
            className="h-16 w-16 rounded-full border border-border object-cover"
        />
    ) : (
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-soft font-display text-xl font-bold text-primary">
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
        <span className={`inline-flex rounded-full border px-3 py-1.5 font-ui text-[11px] font-bold ${styles[status] || styles.unverified}`}>
            {labels[status] || "Not Verified"}
        </span>
    );
}

export default function RecruiterProfilePage() {
    const router = useRouter();
    const [profile, setProfile] = useState(EMPTY_PROFILE);
    const [originalProfile, setOriginalProfile] = useState(EMPTY_PROFILE);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [avatarUploading, setAvatarUploading] = useState(false);
    const [avatarError, setAvatarError] = useState("");
    const [avatarSuccess, setAvatarSuccess] = useState("");
    const avatarInputRef = useRef(null);

    const [companyLogoUploading, setCompanyLogoUploading] = useState(false);
    const [companyLogoError, setCompanyLogoError] = useState("");
    const [companyLogoSuccess, setCompanyLogoSuccess] = useState("");
    const companyLogoInputRef = useRef(null);

    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [deleteError, setDeleteError] = useState("");
    const [deletingAccount, setDeletingAccount] = useState(false);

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
                throw new Error(result.message || "Unable to load your profile.");
            }

            const data = {
                recruiter: {
                    ...EMPTY_PROFILE.recruiter,
                    ...result.data.recruiter,
                    status: result.data.recruiter?.status || "",
                    isEmailVerified: Boolean(result.data.recruiter?.isEmailVerified),
                },
                company: {
                    ...EMPTY_PROFILE.company,
                    ...result.data.company,
                    identityStatus:
                        result.data.recruiter?.status === "pending"
                            ? "pending"
                            : result.data.recruiter?.status === "active"
                                ? "verified"
                                : "unverified",
                    headquarters: {
                        ...EMPTY_PROFILE.company.headquarters,
                        ...result.data.company?.headquarters,
                    },
                },
            };

            setProfile(data);
            setOriginalProfile(data);
        } catch (err) {
            setError(err.message || "Something went wrong while loading your profile.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        queueMicrotask(() => fetchProfile());
    }, [fetchProfile]);

    function updateRecruiter(key, value) {
        setProfile((previous) => ({
            ...previous,
            recruiter: { ...previous.recruiter, [key]: value },
        }));
        setSuccess("");
    }

    function updateCompany(key, value) {
        setProfile((previous) => ({
            ...previous,
            company: { ...previous.company, [key]: value },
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

    function cancelEditing() {
        setProfile(originalProfile);
        setEditing(false);
        setError("");
        setSuccess("");
    }

    async function saveProfile(event) {
        event.preventDefault();
        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const response = await fetch("/api/recruiter/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(profile),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to save profile changes.");
            }

            const updated = {
                recruiter: {
                    ...EMPTY_PROFILE.recruiter,
                    ...result.data.recruiter,
                    status: result.data.recruiter?.status || "",
                    isEmailVerified: Boolean(result.data.recruiter?.isEmailVerified),
                },
                company: {
                    ...EMPTY_PROFILE.company,
                    ...result.data.company,
                    identityStatus:
                        result.data.recruiter?.status === "pending"
                            ? "pending"
                            : result.data.recruiter?.status === "active"
                                ? "verified"
                                : "unverified",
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
            setError(err.message || "Something went wrong while saving your profile.");
        } finally {
            setSaving(false);
        }
    }

    async function handleAvatarChange(event) {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) return;

        setAvatarError("");
        setAvatarSuccess("");

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            setAvatarError("Choose a JPG, PNG or WebP image.");
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            setAvatarError("Profile photos must be 2 MB or smaller.");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        setAvatarUploading(true);

        try {
            const response = await fetch("/api/profile/avatar", {
                method: "POST",
                body: formData,
                credentials: "include",
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to upload profile photo.");
            }

            const avatarUrl = result.data?.avatarUrl;

            setProfile((previous) => ({
                ...previous,
                recruiter: { ...previous.recruiter, avatarUrl },
            }));

            setOriginalProfile((previous) => ({
                ...previous,
                recruiter: { ...previous.recruiter, avatarUrl },
            }));

            setAvatarSuccess("Profile photo updated.");
        } catch (err) {
            setAvatarError(err.message || "Unable to upload profile photo.");
        } finally {
            setAvatarUploading(false);
        }
    }

    async function handleCompanyLogoChange(event) {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) return;

        setCompanyLogoError("");
        setCompanyLogoSuccess("");

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            setCompanyLogoError("Choose a JPG, PNG or WebP image.");
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            setCompanyLogoError("Company logos must be 2 MB or smaller.");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);
        setCompanyLogoUploading(true);

        try {
            const response = await fetch("/api/recruiter/company/avatar", {
                method: "POST",
                body: formData,
                credentials: "include",
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to upload company logo.");
            }

            const logoUrl = result.data?.logoUrl;

            setProfile((previous) => ({
                ...previous,
                company: { ...previous.company, logoUrl },
            }));

            setOriginalProfile((previous) => ({
                ...previous,
                company: { ...previous.company, logoUrl },
            }));

            setCompanyLogoSuccess("Company logo updated.");
        } catch (err) {
            setCompanyLogoError(err.message || "Unable to upload company logo.");
        } finally {
            setCompanyLogoUploading(false);
        }
    }

    async function handleDeleteAccount(event) {
        event.preventDefault();
        setDeleteError("");

        if (!deletePassword) {
            setDeleteError("Enter your password to continue.");
            return;
        }

        setDeletingAccount(true);

        try {
            const response = await fetch("/api/recruiter/account/delete", {
                method: "DELETE",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password: deletePassword }),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to delete your account.");
            }

            router.push("/login?accountDeleted=true");
        } catch (err) {
            setDeleteError(err.message || "Unable to delete your account.");
            setDeletingAccount(false);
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
                    <p className="mt-2 text-sm text-text-secondary">{error}</p>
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
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditing(true);
                                        setSuccess("");
                                        setError("");
                                    }}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-ui text-xs font-bold text-white hover:opacity-90"
                                >
                                    Edit Profile
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDeleteDialogOpen(true);
                                        setDeletePassword("");
                                        setDeleteError("");
                                    }}
                                    className="rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 font-ui text-xs font-bold text-red-700 hover:bg-red-100"
                                >
                                    Delete Account
                                </button>
                            </div>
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
                                    type="submit"
                                    form="recruiter-profile-form"
                                    disabled={saving}
                                    className="rounded-xl bg-primary px-5 py-2.5 font-ui text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                                >
                                    {saving ? "Saving..." : "Save Changes"}
                                </button>
                            </div>
                        )}
                    </div>
                </section>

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

                <form id="recruiter-profile-form" onSubmit={saveProfile} className="space-y-7">
                    <ProfileSection
                        title="Company Identity"
                        description="Your organization's public identity on InternCheck."
                    >
                        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                            <div className="relative h-20 w-20 shrink-0">
                                {profile.company.logoUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={profile.company.logoUrl}
                                        alt={`${profile.company.name || "Company"} logo`}
                                        className="h-20 w-20 rounded-2xl border border-border object-cover"
                                    />
                                ) : (
                                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/10 bg-rose-soft font-display text-2xl font-bold text-primary">
                                        {(profile.company.name || "C").slice(0, 1).toUpperCase()}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => companyLogoInputRef.current?.click()}
                                    disabled={companyLogoUploading}
                                    aria-label="Upload company logo"
                                    className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary text-white shadow-md hover:opacity-90 disabled:opacity-60"
                                >
                                    {companyLogoUploading ? (
                                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                    ) : (
                                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />
                                        </svg>
                                    )}
                                </button>
                                <input
                                    ref={companyLogoInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={handleCompanyLogoChange}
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
                                    <StatusBadge status={profile.company.identityStatus} />
                                </div>
                                <p className="mt-2 text-[11px] text-text-muted">
                                    JPG, PNG or WebP · Maximum 2 MB
                                </p>
                                {companyLogoError && (
                                    <p className="mt-1 text-xs text-red-600">{companyLogoError}</p>
                                )}
                                {companyLogoSuccess && (
                                    <p className="mt-1 text-xs text-success">{companyLogoSuccess}</p>
                                )}
                            </div>
                        </div>
                    </ProfileSection>

                    <ProfileSection
                        title="Recruiter Information"
                        description="Your personal details and professional contact information."
                    >
                        <div className="mb-5 flex items-center gap-4 border-b border-border pb-5">
                            <div className="relative h-16 w-16 shrink-0">
                                <Avatar
                                    name={profile.recruiter.name}
                                    imageUrl={profile.recruiter.avatarUrl}
                                />
                                <button
                                    type="button"
                                    onClick={() => avatarInputRef.current?.click()}
                                    disabled={avatarUploading}
                                    aria-label="Upload profile photo"
                                    className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary text-white shadow-md hover:opacity-90 disabled:opacity-60"
                                >
                                    {avatarUploading ? (
                                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                    ) : (
                                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />
                                        </svg>
                                    )}
                                </button>
                                <input
                                    ref={avatarInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={handleAvatarChange}
                                />
                            </div>

                            <div>
                                <h3 className="font-ui text-sm font-bold text-text">
                                    {profile.recruiter.name}
                                </h3>
                                <p className="mt-1 text-xs text-text-muted">
                                    {profile.recruiter.jobTitle || "Recruiter"}
                                </p>
                                {avatarError && (
                                    <p className="mt-1 text-xs text-red-600">{avatarError}</p>
                                )}
                                {avatarSuccess && (
                                    <p className="mt-1 text-xs text-success">{avatarSuccess}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            <FormField
                                label="Full Name"
                                value={profile.recruiter.name}
                                onChange={(event) => updateRecruiter("name", event.target.value)}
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
                                {profile.recruiter.status !== "active" && (
                                    <EmailVerification
                                        email={profile.recruiter.email}
                                        isVerified={profile.recruiter.isEmailVerified}
                                        onVerified={() => setProfile((previous) => ({
                                            ...previous,
                                            recruiter: {
                                                ...previous.recruiter,
                                                isEmailVerified: true,
                                            },
                                        }))}
                                    />
                                )}
                            </div>

                            <FormField
                                label="Job Title"
                                value={profile.recruiter.jobTitle}
                                onChange={(event) => updateRecruiter("jobTitle", event.target.value)}
                                disabled={!editing}
                                required
                            />
                        </div>

                        <p className="mt-4 text-xs text-text-muted">
                            Your login email is read-only. Email changes are not supported by the current account API.
                        </p>
                    </ProfileSection>

                    <ProfileSection
                        title="Company Information"
                        description="Information displayed to students viewing your internship listings."
                    >
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            <FormField
                                label="Company Name"
                                value={profile.company.name}
                                onChange={(event) => updateCompany("name", event.target.value)}
                                disabled={!editing}
                                required
                            />
                            <FormField
                                label="Company Website"
                                type="url"
                                value={profile.company.website}
                                onChange={(event) => updateCompany("website", event.target.value)}
                                disabled={!editing}
                                placeholder="https://example.com"
                            />
                            <label className="block space-y-2">
                                <span className="font-ui text-xs font-semibold text-text-secondary">
                                    Industry
                                </span>
                                <select
                                    value={profile.company.industry}
                                    onChange={(event) => updateCompany("industry", event.target.value)}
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
                                onChange={(event) => updateCompany("contactEmail", event.target.value)}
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
                                    onChange={(event) => updateCompany("description", event.target.value)}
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

                    <ProfileSection
                        title="Company Headquarters"
                        description="The registered or primary location of your organization."
                    >
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                            <FormField
                                label="City"
                                value={profile.company.headquarters.city}
                                onChange={(event) => updateHeadquarters("city", event.target.value)}
                                disabled={!editing}
                                placeholder="e.g. New Delhi"
                            />
                            <FormField
                                label="State"
                                value={profile.company.headquarters.state}
                                onChange={(event) => updateHeadquarters("state", event.target.value)}
                                disabled={!editing}
                                placeholder="e.g. Delhi"
                            />
                            <FormField
                                label="Country"
                                value={profile.company.headquarters.country}
                                onChange={(event) => updateHeadquarters("country", event.target.value)}
                                disabled={!editing}
                                placeholder="e.g. India"
                            />
                        </div>
                    </ProfileSection>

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
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-primary px-6 py-3 font-ui text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                            >
                                {saving ? "Saving..." : "Save Profile"}
                            </button>
                        </div>
                    )}
                </form>
            </div>

            {deleteDialogOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-4 py-6">
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-recruiter-title"
                        className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl"
                    >
                        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-red-700">
                            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                                <path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11v5m4-5v5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>

                        <h2 id="delete-recruiter-title" className="font-display text-xl font-semibold text-text">
                            Delete your recruiter account?
                        </h2>

                        <p className="mt-2 text-sm leading-6 text-text-secondary">
                            Your recruiter account, profile, notifications and email-verification data will be deleted. Your company records, internship listings, verification history and student applications will be retained.
                        </p>

                        <p className="mt-3 text-sm font-semibold text-red-700">
                            This action cannot be undone.
                        </p>

                        <form onSubmit={handleDeleteAccount} className="mt-5 space-y-3">
                            <label htmlFor="delete-recruiter-password" className="block text-xs font-bold text-text-secondary">
                                Enter your current password to confirm
                            </label>
                            <input
                                id="delete-recruiter-password"
                                type="password"
                                autoComplete="current-password"
                                value={deletePassword}
                                onChange={(event) => setDeletePassword(event.target.value)}
                                disabled={deletingAccount}
                                required
                                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                                placeholder="Your password"
                            />

                            {deleteError && (
                                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                                    {deleteError}
                                </p>
                            )}

                            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                                <button
                                    type="button"
                                    onClick={() => setDeleteDialogOpen(false)}
                                    disabled={deletingAccount}
                                    className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-text-secondary hover:bg-surface-alt disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={deletingAccount || !deletePassword}
                                    className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {deletingAccount ? "Deleting account..." : "Permanently Delete"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
}
