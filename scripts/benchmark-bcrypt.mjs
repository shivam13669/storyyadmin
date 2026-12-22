import { performance } from 'node:perf_hooks';
import bcrypt from 'bcrypt';
import bcryptjs from 'bcryptjs';

const password = 'benchmark-only-' + process.pid + '-' + Date.now();
const rounds = 10;
const samples = 7;

async function measure(name, impl) {
  const hash = await impl.hash(password, 10);
  const verified = await impl.compare(password, hash);
  if (!verified) throw new Error(name + ' verification failed');

  const times = [];
  for (let i = 0; i < samples + 2; i++) {
    const start = performance.now();
    await impl.compare(password, hash);
    const elapsed = performance.now() - start;
    if (i >= 2) times.push(elapsed);
  }
  times.sort((a, b) => a - b);
  return { name, medianMs: Number(times[Math.floor(times.length / 2)].toFixed(2)), samples: times.length };
}

const results = await Promise.all([
  measure('native bcrypt', bcrypt),
  measure('bcryptjs', bcryptjs),
]);
console.log(JSON.stringify({ cost: 10, results }, null, 2));
