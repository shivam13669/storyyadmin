import { parentPort } from 'node:worker_threads';
import bcrypt from 'bcryptjs';

parentPort.on('message', async ({ id, password, hash }) => {
  try {
    const valid = await bcrypt.compare(password, hash);
    parentPort.postMessage({ id, valid });
  } catch (error) {
    parentPort.postMessage({
      id,
      error: error instanceof Error ? error.message : 'Password verification failed'
    });
  }
});
