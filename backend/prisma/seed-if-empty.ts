/**
 * Loads the demo data only when the database has no users yet, so a container
 * restart never wipes real data. Used by docker/entrypoint.sh when
 * SEED_DEMO_DATA=true.
 */
import { prisma } from '../src/lib/prisma.js';

const users = await prisma.user.count();
if (users > 0) {
  console.log(`Database already has ${users} users; skipping demo data.`);
  await prisma.$disconnect();
} else {
  console.log('Empty database: loading demo data.');
  process.env.SEED_FORCE = 'true';
  await import('./seed.js');
}
