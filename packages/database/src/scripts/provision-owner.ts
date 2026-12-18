import { prisma } from '../index';
import {
  OwnerProvisioningError,
  provisionExistingOwner,
} from '../owner-provisioning';

// Only this operator tool knows the expected legacy identity. Login and API
// authorization continue to resolve persisted roles without email exceptions.
const OWNER_EMAIL = 'firstayomike@gmail.com';

async function main() {
  const [mode, environment, ...extra] = process.argv.slice(2);
  if (
    extra.length ||
    (mode !== 'verify' && mode !== 'apply') ||
    (environment !== 'LOCAL' && environment !== 'STAGING') ||
    process.env.PLATFORM_ENVIRONMENT !== environment ||
    (environment === 'LOCAL' && process.env.NODE_ENV !== 'development')
  ) {
    throw new OwnerProvisioningError(
      'Use verify or apply and explicitly confirm the matching LOCAL (development) or STAGING environment.',
    );
  }
  const result = await provisionExistingOwner(prisma, OWNER_EMAIL, mode);
  for (const account of result.otherPrivileged) {
    process.stdout.write(
      `Other privileged account for review (unchanged): ${account.id} ${account.status}\n`,
    );
  }
  if (!result.verified) {
    throw new OwnerProvisioningError(
      'Existing account does not have the Owner role. Verification made no changes.',
    );
  }
  process.stdout.write(
    `${environment}: Owner ${result.assigned ? 'assigned' : 'verified'} for existing user ${result.userId}.\n`,
  );
}

main()
  .catch((error: unknown) => {
    process.stderr.write(
      `${error instanceof OwnerProvisioningError ? error.message : 'Owner operation failed; check the selected environment and database connection.'}\n`,
    );
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
