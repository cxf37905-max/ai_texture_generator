import * as operations from './operations.schema';
export * from './operations.schema';
import * as authSchema from './auth.schema';
import * as appSchema from './app.schema';
import * as textureSchema from './texture-generation.schema';
import * as refundSchema from './payment-refund.schema';

/**
 * Re-export all tables so drizzle-kit can discover them when reading this file.
 * https://orm.drizzle.team/docs/drizzle-kit-generate
 */
export * from './auth.schema';
export * from './app.schema';
export * from './texture-generation.schema';
export * from './payment-refund.schema';

export const schema = {
  ...authSchema,
  ...operations,
  ...appSchema,
  ...textureSchema,
  ...refundSchema,
} as const;
