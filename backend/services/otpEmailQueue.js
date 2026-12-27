import { getDB } from '../db/index.js';
import { sendOTPEmail } from './emailService.js';
import { decryptOTPForEmail } from '../utils/otpEmailCrypto.js';

let polling = false;
let timer = null;

async function processOTPEmailQueue() {
  if (polling) return;
  polling = true;
  try {
    const db = getDB();
    const jobs = await db.claimOTPEmailJobs(10);
    for (const job of jobs) {
      try {
        if (Date.now() >= new Date(job.expires_at).getTime()) {
          await db.markOTPEmailJobFailed(job.id, 'OTP expired before email delivery', new Date().toISOString(), 1);
          continue;
        }
        const otp = decryptOTPForEmail(job.encrypted_otp);
        await sendOTPEmail(job.email, otp);
        await db.markOTPEmailJobSent(job.id);
      } catch (error) {
        const attempts = Number(job.attempts || 0) + 1;
        const delayMs = Math.min(60_000, 5_000 * (2 ** Math.max(0, attempts - 1)));
        const nextAttemptAt = new Date(Date.now() + delayMs).toISOString();
        await db.markOTPEmailJobFailed(job.id, error.message, nextAttemptAt, 3);
        console.error('[OTP_EMAIL_QUEUE] Delivery failed.', { attempt: attempts, message: error.message });
      }
    }
  } catch (error) {
    console.error('[OTP_EMAIL_QUEUE] Worker error:', error.message);
  } finally {
    polling = false;
  }
}

export function startOTPEmailWorker() {
  if (timer) return;
  timer = setInterval(processOTPEmailQueue, 2000);
  timer.unref?.();
  processOTPEmailQueue();
}
