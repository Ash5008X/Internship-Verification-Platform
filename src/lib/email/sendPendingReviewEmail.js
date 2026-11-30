import "server-only";
import nodemailer from "nodemailer";

function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
    })[character]);
}

export async function sendPendingReviewEmail({
    email, recruiterName, internshipTitle, internshipId, assessment, verificationChecks = [],
}) {
    const sender = process.env.GMAIL_USER;
    const password = process.env.GMAIL_APP_PASSWORD;
    if (!sender || !password) throw new Error("Gmail SMTP credentials are not configured.");
    if (!email) throw new Error("Recruiter email address is missing.");

    const reasons = assessment?.reasons || [];
    const rules = assessment?.triggeredRules || [];
    const unresolvedChecks = verificationChecks.filter((check) =>
        ["failed", "inconclusive"].includes(String(check.status || "").toLowerCase())
    );

    const safeName = escapeHtml(recruiterName || "Recruiter");
    const safeTitle = escapeHtml(internshipTitle || "Internship listing");
    const safeId = escapeHtml(internshipId);
    const reasonHtml = reasons.length
        ? reasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join("")
        : "<li>No specific risk-rule reason was returned.</li>";
    const ruleHtml = rules.map((rule) => `
        <li style="margin-bottom:10px">
            <strong>${escapeHtml(rule.ruleId)}</strong>: ${escapeHtml(rule.description)}
            ${rule.observed ? `<div style="color:#766b70;font-size:13px">Observed: ${escapeHtml(rule.observed)}</div>` : ""}
        </li>`).join("");
    const checkHtml = unresolvedChecks.map((check) => `
        <li><strong>${escapeHtml(check.checkType)}</strong> (${escapeHtml(check.status)})
        ${check.notes ? `: ${escapeHtml(check.notes)}` : ""}</li>`).join("");

    const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com", port: 465, secure: true,
        auth: { user: sender, pass: password.replace(/\s/g, "") },
    });

    return transporter.sendMail({
        from: { name: "InternCheck", address: sender },
        to: email,
        subject: `Action required: ${internshipTitle || "Internship"} is pending`,
        text: `Hello ${recruiterName || "Recruiter"},

Your internship "${internshipTitle || "Internship"}" is pending because the automated assessment requires additional attention.

Internship ID: ${internshipId}
Risk score: ${assessment?.score ?? "Not available"}
Severity: ${assessment?.severity ?? "Not available"}

Reasons:
${reasons.map((reason) => `- ${reason}`).join("\n") || "- No specific reason returned."}

Triggered rules:
${rules.map((rule) => `- ${rule.ruleId}: ${rule.description}${rule.observed ? ` (Observed: ${rule.observed})` : ""}`).join("\n") || "- None"}

Verification checks requiring attention:
${unresolvedChecks.map((check) => `- ${check.checkType}: ${check.status}${check.notes ? ` - ${check.notes}` : ""}`).join("\n") || "- None"}

Correct the listing in your recruiter dashboard and resubmit it for automated assessment. You may instead withdraw it or create a new listing. It remains unpublished while pending.

InternCheck Team`,
        html: `
        <div style="padding:28px;background:#f7f3f5;font-family:Arial;color:#30252a">
          <div style="max-width:640px;margin:auto;padding:30px;background:white;border-radius:16px">
            <h2 style="color:#812044">InternCheck</h2>
            <h2>Your internship listing is pending</h2>
            <p>Hello ${safeName},</p>
            <p>The automated assessment for <strong>${safeTitle}</strong> requires additional attention. It is not visible to students while pending.</p>
            <p><strong>Internship ID:</strong> ${safeId}<br/>
            <strong>Risk score:</strong> ${escapeHtml(assessment?.score ?? "Not available")}<br/>
            <strong>Severity:</strong> ${escapeHtml(assessment?.severity ?? "Not available")}</p>
            <h3 style="color:#812044">Why it was marked pending</h3>
            <ul style="line-height:1.6">${reasonHtml}</ul>
            ${ruleHtml ? `<h3 style="color:#812044">Triggered risk rules</h3><ul style="line-height:1.6">${ruleHtml}</ul>` : ""}
            ${checkHtml ? `<h3 style="color:#812044">Verification checks requiring attention</h3><ul>${checkHtml}</ul>` : ""}
            <h3 style="color:#812044">What you can do</h3>
            <ol style="line-height:1.7">
              <li>Open the listing in your recruiter dashboard.</li>
              <li>Correct the relevant information and resubmit it for automated assessment.</li>
              <li>Alternatively, withdraw the listing or create a new one.</li>
            </ol>
            <p>The listing remains unpublished until approved.</p>
            <hr style="border:0;border-top:1px solid #eee"/>
            <p style="font-size:12px;color:#888">InternCheck · Verified Internships</p>
          </div>
        </div>`,
    });
}
