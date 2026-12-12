import { defineConfig } from 'vitest/config';

// Seeded AI-vs-AI fights are CPU-heavy; CI runs packages in parallel on small runners.
export default defineConfig({ test: { testTimeout: 30_000 } });
