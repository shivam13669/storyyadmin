import { getDB } from '../db/index.js';
import { sendOTPEmail } from './emailService.js';
import { decryptOTPForEmail } from '../utils/otpEmailCrypto.js';

const QUEUE_BATCH_SIZE = 10;
const EMAIL_DELIVERY_CONCURRENCY = 5;

let polling = false;
let timer = null;

async function processOTPEmailJob(db, job) {
  try {
    if (Date.now() >= new Date(job.expires_at).getTime()) {
      await db.markOTPEmailJobFailed(
        job.id,
        'OTP expired before email delivery',
        new Date().toISOString(),
        1
      );
      return;
    }

    const otp = decryptOTPForEmail(job.encrypted_otp);
    await sendOTPEmail(job.email, otp);
    await db.markOTPEmailJobSent(job.id);
  } catch (error) {
    const attempts = Number(job.attempts || 0) + 1;
    const delayMs = Math.min(60_000, 5_000 * (2 ** Math.max(0, attempts - 1)));
    const nextAttemptAt = new Date(Date.now() + delayMs).toISOString();

    try {
      await db.markOTPEmailJobFailed(job.id, error.message, nextAttemptAt, 3);
    } catch (updateError) {
      console.error('[OTP_EMAIL_QUEUE] Could not update failed job.', {
        jobId: job.id,
        message: updateError.message,
      });
    }

    console.error('[OTP_EMAIL_QUEUE] Delivery failed.', {
      jobId: job.id,
      attempt: attempts,
      message: error.message,
    });
  }
}

async function processOTPEmailQueue() {
  if (polling) return;
  polling = true;

  try {
    const db = getDB();
    const jobs = await db.claimOTPEmailJobs(QUEUE_BATCH_SIZE);

    // Process a bounded number of emails concurrently; one slow delivery
    // must not hold up the other jobs in the claimed batch.
    for (let index = 0; index < jobs.length; index += EMAIL_DELIVERY_CONCURRENCY) {
      const batch = jobs.slice(index, index + EMAIL_DELIVERY_CONCURRENCY);
      await Promise.all(batch.map((job) => processOTPEmailJob(db, job)));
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
