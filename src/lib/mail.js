const appUrl = () => process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export async function sendEmail({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM || "Technonaire Easy Website <onboarding@resend.dev>";
  const isProd = process.env.NODE_ENV === "production";

  if (!apiKey) {
    if (isProd) {
      throw new Error(
        "Email is not configured. Set RESEND_API_KEY (and MAIL_FROM) on the server.",
      );
    }
    console.log("\n========== EMAIL (dev — set RESEND_API_KEY to send) ==========");
    console.log("To:", to);
    console.log("Subject:", subject);
    console.log(text || html);
    console.log("============================================================\n");
    return { ok: true, mocked: true };
  }

  const { Resend } = await import("resend");
  const resend = new Resend(apiKey);
  const result = await resend.emails.send({
    from,
    to: [to],
    subject,
    html,
    text,
  });

  if (result.error) {
    throw new Error(result.error.message || "Failed to send email");
  }

  return { ok: true, id: result.data?.id };
}

const COMPANY_NAME = "Technonaire";
const COMPANY_TAGLINE =
  "Websites, CRM & growth systems — built for you, without the technical headache.";
const AGENCY_URL = () => process.env.NEXT_PUBLIC_TECHNONAIRE_URL || "https://technonaire.com";

/** Signup: email the temporary owner login. */
export async function sendTemporaryLoginEmail({
  to,
  name,
  loginUrl,
  email,
  password,
  previewUrl,
}) {
  const base = appUrl();
  const logoUrl = `${base}/email-logo.png`;
  const siteUrl = AGENCY_URL();
  const subject = "Your Easy Website login — sample site is ready";
  const greetingName = escapeHtml(name || "there");
  const safeLogin = escapeHtml(loginUrl);
  const safeEmail = escapeHtml(email);
  const safePassword = escapeHtml(password);
  const safePreview = previewUrl ? escapeHtml(previewUrl) : "";

  const text = [
    `Hi ${name || "there"},`,
    ``,
    `Your sample website is ready.`,
    `Sign in with this temporary login, then choose your own password:`,
    ``,
    `Login: ${loginUrl}`,
    `Email: ${email}`,
    `Temporary password: ${password}`,
    previewUrl ? `Preview: ${previewUrl}` : null,
    ``,
    `On first login you’ll set a new password.`,
    ``,
    `— ${COMPANY_NAME}`,
    COMPANY_TAGLINE,
    siteUrl,
  ]
    .filter((line) => line != null)
    .join("\n");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#eef2f7;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef2f7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 28px rgba(4,11,26,0.08);">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#0891b2,#2563eb);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:36px 36px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#14201c;">
              <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#0b3d91;font-weight:700;">
                Easy Website
              </p>
              <h1 style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:700;color:#040b1a;">
                Your sample site is ready
              </h1>
              <p style="margin:0 0 14px;font-size:16px;line-height:1.65;color:#1a2a24;">
                Hi ${greetingName},
              </p>
              <p style="margin:0 0 20px;font-size:16px;line-height:1.65;color:#33443d;">
                Sign in with this temporary login, then choose your own password.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;background:#f4f7fb;border-radius:12px;">
                <tr>
                  <td style="padding:16px 18px;font-size:14px;line-height:1.7;color:#1a2a24;">
                    <strong>Email:</strong> ${safeEmail}<br />
                    <strong>Temporary password:</strong> ${safePassword}
                  </td>
                </tr>
              </table>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;">
                <tr>
                  <td style="border-radius:999px;background:#0b3d91;">
                    <a href="${safeLogin}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">
                      Sign in
                    </a>
                  </td>
                </tr>
              </table>
              ${
                safePreview
                  ? `<p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#5c6b64;">Preview: <a href="${safePreview}" style="color:#0b3d91;">${safePreview}</a></p>`
                  : ""
              }
              <p style="margin:16px 0 0;font-size:14px;line-height:1.55;color:#5c6b64;">
                On first login you’ll set a new password. If you did not request this site, you can ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 36px;">
              <div style="border-top:1px solid #e4eaf1;font-size:0;line-height:0;">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 36px 36px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
              <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:#040b1a;">${COMPANY_NAME}</p>
              <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#5c6b64;">${COMPANY_TAGLINE}</p>
              <p style="margin:0;"><a href="${siteUrl}" style="font-size:13px;font-weight:600;color:#0b3d91;text-decoration:none;">technonaire.com →</a></p>
              <img src="${logoUrl}" alt="" width="1" height="1" style="display:none;" />
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return sendEmail({ to, subject, html, text });
}

/** Guest verification: send the same chat token link by email. */
export async function sendChatLinkEmail({ to, name, accessToken }) {
  const base = appUrl();
  const chatUrl = `${base}/messages?token=${encodeURIComponent(accessToken)}`;
  const logoUrl = `${base}/email-logo.png`;
  const siteUrl = AGENCY_URL();
  const subject = "Your Easy Website chat link — open to continue";
  const greetingName = escapeHtml(name || "there");

  const text = [
    `Hi ${name || "there"},`,
    ``,
    `Thanks for starting with Easy Website.`,
    `Open this private chat link to verify your email. Your sample website draft and login will be waiting in the chat:`,
    ``,
    chatUrl,
    ``,
    `Keep this email — the same link is how you return to your conversation.`,
    ``,
    `— ${COMPANY_NAME}`,
    COMPANY_TAGLINE,
    siteUrl,
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#eef2f7;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef2f7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 28px rgba(4,11,26,0.08);">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#0891b2,#2563eb);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:36px 36px 28px;font-family:Georgia,'Times New Roman',serif;color:#14201c;">
              <p style="margin:0 0 6px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#0b3d91;font-weight:700;">
                Easy Website
              </p>
              <h1 style="margin:0 0 20px;font-size:26px;line-height:1.25;font-weight:700;color:#040b1a;">
                Your private chat link
              </h1>
              <p style="margin:0 0 14px;font-size:16px;line-height:1.65;color:#1a2a24;">
                Hi ${greetingName},
              </p>
              <p style="margin:0 0 24px;font-size:16px;line-height:1.65;color:#33443d;">
                Open the link below to verify your email. Your sample website draft and login will be waiting in the chat.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;">
                <tr>
                  <td style="border-radius:999px;background:#0b3d91;">
                    <a href="${chatUrl}" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">
                      Open my chat
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;line-height:1.5;color:#7a8a83;word-break:break-all;">
                Or paste this link:<br />
                <a href="${chatUrl}" style="color:#0b3d91;text-decoration:underline;">${chatUrl}</a>
              </p>
              <p style="margin:20px 0 0;font-size:14px;line-height:1.55;color:#5c6b64;">
                Keep this email — the same link is how you return to your conversation.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 36px;">
              <div style="border-top:1px solid #e4eaf1;font-size:0;line-height:0;">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 36px 36px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="padding:0 0 14px;">
                    <a href="${siteUrl}" style="text-decoration:none;">
                      <img src="${logoUrl}" alt="Technonaire" width="140" height="76" style="display:block;border:0;outline:none;width:140px;height:auto;max-width:140px;" />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td>
                    <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:#040b1a;letter-spacing:-0.01em;">
                      ${COMPANY_NAME}
                    </p>
                    <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#5c6b64;max-width:360px;">
                      ${COMPANY_TAGLINE}
                    </p>
                    <p style="margin:0;">
                      <a href="${siteUrl}" style="font-size:13px;font-weight:600;color:#0b3d91;text-decoration:none;">
                        technonaire.com →
                      </a>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        <p style="margin:20px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;line-height:1.5;color:#8a97a3;">
          You’re receiving this because you started a chat with Technonaire Easy Website.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return sendEmail({ to, subject, html, text });
}

/** Password reset link email. */
export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const base = appUrl();
  const logoUrl = `${base}/email-logo.png`;
  const siteUrl = AGENCY_URL();
  const subject = "Reset your Easy Website password";
  const greetingName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(resetUrl);

  const text = [
    `Hi ${name || "there"},`,
    ``,
    `We received a request to reset your Easy Website password.`,
    `Open this link within 2 hours to choose a new password:`,
    ``,
    resetUrl,
    ``,
    `If you didn’t ask for this, you can ignore this email — your password stays the same.`,
    ``,
    `— ${COMPANY_NAME}`,
    COMPANY_TAGLINE,
    siteUrl,
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#eef2f7;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef2f7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 28px rgba(4,11,26,0.08);">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#0891b2,#2563eb);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 32px 8px;text-align:center;">
              <img src="${logoUrl}" alt="${COMPANY_NAME}" width="140" style="display:inline-block;max-width:140px;height:auto;" />
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
              <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">Reset your password</h1>
              <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">Hi ${greetingName},</p>
              <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">
                We received a request to reset your Easy Website password. This link expires in 2 hours.
              </p>
              <p style="margin:0 0 24px;text-align:center;">
                <a href="${safeUrl}" style="display:inline-block;background:linear-gradient(90deg,#0891b2,#2563eb);color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px;">
                  Choose a new password
                </a>
              </p>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
                If the button doesn’t work, paste this link into your browser:<br />
                <a href="${safeUrl}" style="color:#0891b2;word-break:break-all;">${safeUrl}</a>
              </p>
              <p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#64748b;">
                If you didn’t ask for this, ignore this email — your password stays the same.
              </p>
            </td>
          </tr>
        </table>
        <p style="margin:20px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;line-height:1.5;color:#8a97a3;">
          ${escapeHtml(COMPANY_TAGLINE)} · <a href="${siteUrl}" style="color:#64748b;">${escapeHtml(siteUrl)}</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return sendEmail({ to, subject, html, text });
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
