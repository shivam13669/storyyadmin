
import { Resend } from 'resend';

// Initialize Resend client (lazily)
let resend = null;

function getResendClient() {
  if (!resend) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error('RESEND_API_KEY environment variable is not set');
    }
    resend = new Resend(apiKey);
  }
  return resend;
}

/**
 * Send OTP email to user
 * @param {string} email - Recipient email address
 * @param {string} otp - 6-digit OTP code
 * @returns {Promise<Object>} Email send result
 */
export async function sendOTPEmail(email, otp) {
  try {
    // ---------- Email design assets (hosted on the website: public/email/*) ----------
    // Emails cannot use inline <svg> or .svg files (Gmail/Outlook block them) → PNG/JPG only.
    const ASSET = (process.env.EMAIL_ASSET_BASE || 'https://www.storiesbyfoot.com/email').replace(/\/$/, '');
    const HEADER_IMG = `${ASSET}/email-header.png`;
    const MOUNTAINS_IMG = `${ASSET}/email-mountains.png`;
    const ICON_SHIELD = `${ASSET}/email-icon-shield.png`;
    const ICON_CLOCK = `${ASSET}/email-icon-clock.png`;
    const ICON_LOCK = `${ASSET}/email-icon-lock.png`;
    const FONT = "'Segoe UI', -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif";

    // One box per digit (works for any OTP length)
    const digitCells = String(otp)
      .split('')
      .map(
        (d) => `<td class="otp-cell" width="46" height="54" align="center" valign="middle" style="width:46px;height:54px;background-color:#ffffff;border:1px solid #f6c48d;border-radius:10px;font-family:${FONT};font-size:28px;line-height:54px;font-weight:700;color:#0b1b2b;">${d}</td>`
      )
      .join('<td width="8" style="width:8px;font-size:0;line-height:0;">&nbsp;</td>');

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <title>Verify Your Email - Stories by Foot</title>
  <style>
    @media only screen and (max-width: 480px) {
      .px { padding-left: 22px !important; padding-right: 22px !important; }
      .otp-cell { width: 38px !important; height: 48px !important; line-height: 48px !important; font-size: 24px !important; }
      .h1 { font-size: 26px !important; }
      .exp { font-size: 15px !important; }
      .lockcell { width: 44px !important; padding-left: 12px !important; }
      .note { font-size: 14px !important; padding-right: 14px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f4f5f7;">
  <!-- Inbox preview text -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">
    Your Stories by Foot verification code is ${otp}. It expires in 5 minutes.
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f5f7;">
    <tr>
      <td align="center" style="padding:28px 12px;">

        <!-- Card -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 10px 32px rgba(20,30,50,0.10);">

          <!-- Top photo -->
          <tr>
            <td style="padding:0;font-size:0;line-height:0;">
              <img src="${HEADER_IMG}" width="600" alt="Stories by Foot - Travel, Explore, Experience" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;">
            </td>
          </tr>

          <!-- Shield icon + title -->
          <tr>
            <td align="center" style="padding:2px 40px 0 40px;font-size:0;line-height:0;">

              <!-- Shield icon background -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background-color:#fdf3e4;border-radius:14px;">
                <tr>
                  <td width="56" height="56" align="center" valign="middle">
                    <img src="${ICON_SHIELD}" width="56" height="56" alt="" style="display:block;border:0;width:56px;height:56px;">
                  </td>
                </tr>
              </table>

            </td>
          </tr>
          <tr>
            <td align="center" class="h1" style="padding:14px 40px 0 40px;font-family:${FONT};font-size:32px;line-height:40px;font-weight:800;color:#0b1b2b;">
              Verify Your Email
            </td>
          </tr>

          <!-- Intro text -->
          <tr>
            <td class="px" style="padding:22px 52px 0 52px;font-family:${FONT};font-size:16px;line-height:26px;color:#0b1b2b;">
              Hello,<br>
              You requested a verification code to complete your action. Use the code below:
            </td>
          </tr>

          <!-- OTP boxes -->
          <tr>
            <td align="center" class="px" style="padding:24px 40px 0 40px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="background-color:#fdeedd;border-radius:14px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>${digitCells}</tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Expiry -->
          <tr>
            <td align="center" style="padding:20px 40px 0 40px;">

              <!-- Expiry background -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="background-color:#fdf3e4;border-radius:14px;">
                <tr>
                  <td style="padding:12px 18px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
                      <tr>
                        <td valign="middle" style="padding-right:8px;font-size:0;line-height:0;">
                          <img src="${ICON_CLOCK}" width="22" height="22" alt="" style="display:block;border:0;width:22px;height:22px;">
                        </td>
                        <td valign="middle" class="exp" style="font-family:${FONT};font-size:16px;line-height:24px;color:#0b1b2b;">
                          This code expires in <span style="color:#f26b1d;font-weight:700;white-space:nowrap;">5 minutes.</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Security notice -->
          <tr>
            <td class="px" style="padding:24px 52px 0 52px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fdf3e4;border-radius:14px;">
                <tr>
                  <td width="56" class="lockcell" valign="middle" align="center" style="padding:18px 0 18px 18px;font-size:0;line-height:0;">
                    <img src="${ICON_LOCK}" width="34" height="34" alt="" style="display:block;border:0;width:34px;height:34px;">
                  </td>
                  <td valign="middle" class="note" style="padding:16px 20px 16px 12px;font-family:${FONT};font-size:15px;line-height:23px;color:#0b1b2b;">
                    <strong>Security Notice:</strong> If you didn't request this code, please ignore this email. Do not share this code with anyone.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Thank you + mountains background -->
          <tr>
            <td class="px" background="${MOUNTAINS_IMG}" bgcolor="#ffffff" style="padding:30px 52px 92px 52px;background-color:#ffffff;background-image:url('${MOUNTAINS_IMG}');background-repeat:no-repeat;background-position:right bottom;background-size:100% auto;font-family:${FONT};font-size:16px;line-height:24px;color:#0b1b2b;">
              Thank you,<br>
              <strong style="font-size:17px;">Stories by Foot Team</strong>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;">
                <tr><td width="44" height="3" style="width:44px;height:3px;background-color:#f26b1d;font-size:0;line-height:0;">&nbsp;</td></tr>
              </table>
            </td>
          </tr>
        </table>

        <!-- Small footer under the card -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
          <tr>
            <td align="center" style="padding:16px 20px 0 20px;font-family:${FONT};font-size:12px;line-height:18px;color:#8a919b;">
              &copy; ${new Date().getFullYear()} Stories by Foot. All rights reserved.<br>
              This is an automated email. Please do not reply to this message.
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;

    const resendClient = getResendClient();
    const result = await resendClient.emails.send({
      from: 'Stories by Foot <noreply@storiesbyfoot.com>',
      to: email,
      subject: 'Your OTP Verification Code - Stories by Foot',
      html: htmlContent,
      text: `Your OTP verification code is: ${otp}\n\nThis code expires in 5 minutes.\n\nIf you didn't request this code, please ignore this email.`,
    });

    if (result.error) {
      throw new Error(result.error.message);
    }

    console.log(`✅ OTP email sent to ${email}`);
    return {
      success: true,
      message: 'OTP sent successfully',
      messageId: result.data.id,
    };
  } catch (error) {
    console.error(`❌ Failed to send OTP email to ${email}:`, error);
    throw new Error(`Failed to send OTP email: ${error.message}`);
  }
}

/**
 * Verify email configuration
 * @returns {Promise<boolean>} True if configuration is valid
 */
export async function verifyEmailConfig() {
  try {
    if (!process.env.RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY is not set');
    }
    console.log('✅ Email service (Resend) is properly configured');
    return true;
  } catch (error) {
    console.error('❌ Email service configuration failed:', error);
    return false;
  }
}
