import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    // For migrations, use the direct connection URL (port 5432)
    url: process.env.DIRECT_URL,
  },
  migrations: {
    seed: 'npx ts-node --transpile-only prisma/seed.ts',
  },
});