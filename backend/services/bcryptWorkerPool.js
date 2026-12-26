import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

const MAX_WORKERS = Math.min(2, Math.max(1, availableParallelism()));
let nextTaskId = 0;
let workers = [];
const queue = [];

function startWorker(slot) {
  const worker = new Worker(new URL('./bcryptCompareWorker.js', import.meta.url));
  slot.worker = worker;
  slot.busy = false;

  worker.on('message', (message) => {
    const task = slot.task;
    if (!task || message.id !== task.id) return;

    slot.task = null;
    slot.busy = false;

    if (message.error) task.reject(new Error(message.error));
    else task.resolve(Boolean(message.valid));

    dispatch();
  });

  const restart = (error) => {
    if (slot.worker !== worker) return;
    slot.worker = null;

    if (slot.task) {
      slot.task.reject(error instanceof Error ? error : new Error('Password worker stopped'));
      slot.task = null;
    }
    slot.busy = false;

    // Keep the pool available after an unexpected worker failure.
    startWorker(slot);
    dispatch();
  };

  worker.on('error', restart);
  worker.on('exit', (code) => {
    if (slot.worker === worker) {
      restart(new Error(`Password worker exited unexpectedly (code ${code})`));
    }
  });
}

function dispatch() {
  for (const slot of workers) {
    if (!queue.length) break;
    if (!slot.worker || slot.busy) continue;

    const task = queue.shift();
    slot.busy = true;
    slot.task = task;
    slot.worker.postMessage({
      id: task.id,
      password: task.password,
      hash: task.hash
    });
  }
}

function initialize() {
  if (workers.length) return;
  workers = Array.from({ length: MAX_WORKERS }, () => ({}));
  workers.forEach(startWorker);
}

export function comparePasswordInWorker(password, hash) {
  initialize();

  return new Promise((resolve, reject) => {
    queue.push({
      id: ++nextTaskId,
      password,
      hash,
      resolve,
      reject
    });
    dispatch();
  });
}
