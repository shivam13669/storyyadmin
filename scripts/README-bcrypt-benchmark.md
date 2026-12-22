# bcrypt benchmark

The GitHub Actions workflow on this branch installs dependencies, regenerates pnpm-lock.yaml, and compares native bcrypt with bcryptjs at cost 10. It checks that both implementations can verify their own generated hashes and reports median compare latency. This benchmark uses only a synthetic password.
