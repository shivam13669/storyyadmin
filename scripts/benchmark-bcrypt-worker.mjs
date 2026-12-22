import { Worker } from 'node:worker_threads';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { performance, monitorEventLoopDelay } from 'node:perf_hooks';
import bcrypt from 'bcryptjs';

const password = 'render-benchmark-only-' + Date.now();
const hash = await bcrypt.hash(password, 10);
const workerSource = `
  const { parentPort, workerData } = require('node:worker_threads');
  const bcrypt = require(workerData.modulePath);
  parentPort.on('message', async ({ id, hash, password }) => {
    const started = performance.now();
    try {
      const valid = await bcrypt.compare(password, hash);
      parentPort.postMessage({ id, valid, elapsedMs: performance.now() - started });
    } catch (error) {
      parentPort.postMessage({ id, error: error.message });
    }
  });
  const { performance } = require('node:perf_hooks');
`;

function createWorker() {
  return new Worker(workerSource, {
    eval: true,
    workerData: { modulePath: require.resolve('bcryptjs') }
  });
}

function compareInWorker(worker, id) {
  return new Promise((resolve, reject) => {
    const onMessage = (message) => {
      if (message.id !== id) return;
      worker.off('message', onMessage);
      if (message.error) reject(new Error(message.error));
      else resolve(message);
    };
    worker.on('message', onMessage);
    worker.postMessage({ id, hash, password });
  });
}

const worker = createWorker();
await new Promise((resolve, reject) => {
  worker.once('online', resolve);
  worker.once('error', reject);
});

const samples = 5;
const main = [];
const offloaded = [];
const delay = monitorEventLoopDelay({ resolution: 10 });
delay.enable();

try {
  for (let i = 0; i < samples; i++) {
    const started = performance.now();
    const valid = await bcrypt.compare(password, hash);
    main.push(performance.now() - started);
    if (!valid) throw new Error('Main-thread verification failed');
  }

  for (let i = 0; i < samples; i++) {
    const result = await compareInWorker(worker, i);
    if (!result.valid) throw new Error('Worker verification failed');
    offloaded.push(result.elapsedMs);
  }
} finally {
  delay.disable();
  await worker.terminate();
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.floor(sorted.length / 2)].toFixed(2));
};

console.log(JSON.stringify({
  cost: 10,
  samples,
  mainThreadBcryptjsMedianMs: median(main),
  workerThreadBcryptjsMedianMs: median(offloaded),
  eventLoopDelayMeanMs: Number((delay.mean / 1e6).toFixed(2)),
  eventLoopDelayMaxMs: Number((delay.max / 1e6).toFixed(2)),
  note: 'Worker threads improve event-loop isolation, not guaranteed single-login CPU latency.'
}, null, 2));
