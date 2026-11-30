import "server-only";
import nodemailer from "nodemailer";

function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
    })[character]);
}

export async function sendEventNotificationEmail({
    to, recipientName, title, message, actionUrl, subject,
}) {
    const sender = process.env.GMAIL_USER;
    const password = process.env.GMAIL_APP_PASSWORD;

    if (!sender || !password) {
        throw new Error("Gmail SMTP credentials are not configured.");
    }
    if (!to) throw new Error("Notification recipient email is missing.");

    const safeName = escapeHtml(recipientName || "there");
    const safeTitle = escapeHtml(title);
    const safeMessage = escapeHtml(message);
    const safeUrl = actionUrl && /^https?:\/\//i.test(actionUrl)
        ? actionUrl
        : null;

    const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: sender, pass: password.replace(/\s/g, "") },
    });

    return transporter.sendMail({
        from: { name: "InternCheck", address: sender },
        to,
        subject: subject || title,
        text: `Hello ${recipientName || "there"},\n\n${message}${safeUrl ? `\n\nView details: ${safeUrl}` : ""}\n\nInternCheck Team`,
        html: `
          <div style="padding:28px;background:#f7f3f5;font-family:Arial,sans-serif;color:#30252a">
            <div style="max-width:600px;margin:auto;padding:30px;background:#fff;border-radius:16px">
              <h2 style="color:#812044">InternCheck</h2>
              <p>Hello ${safeName},</p>
              <h2>${safeTitle}</h2>
              <p style="line-height:1.7;white-space:pre-line">${safeMessage}</p>
              ${safeUrl ? `<p><a href="${escapeHtml(safeUrl)}" style="display:inline-block;padding:12px 18px;background:#812044;color:#fff;text-decoration:none;border-radius:8px">View details</a></p>` : ""}
              <hr style="border:0;border-top:1px solid #eee;margin:24px 0"/>
              <p style="font-size:12px;color:#888">InternCheck · Verified Internships</p>
            </div>
          </div>`,
    });
}
