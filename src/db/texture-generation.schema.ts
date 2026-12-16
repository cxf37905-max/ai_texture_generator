import { integer, jsonb, pgTable, text, timestamp, index } from 'drizzle-orm/pg-core';
import { user } from './auth.schema';
import type { AiTextureMaps, AiTextureMethod, AiTextureJob, AiTextureResolution } from '@/lib/textures/ai-texture-types';
import type { AiPreviewSettings } from '@/lib/textures/ai-preview-settings';

export const textureGeneration = pgTable('texture_generation', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  method: text('method').notNull().$type<AiTextureMethod>(),
  resolution: integer('resolution').notNull().default(2048).$type<AiTextureResolution>(),
  category: text('category').notNull(),
  inputHash: text('input_hash').notNull(),
  credits: integer('credits').notNull(),
  status: text('status').notNull().$type<AiTextureJob['status']>(),
  requestId: text('request_id'),
  maps: jsonb('maps').$type<AiTextureMaps>(),
  storedMaps: jsonb('stored_maps').$type<AiTextureMaps>(),
  prompt: text('prompt').notNull().default(''),
  previewSettings: jsonb('preview_settings').$type<AiPreviewSettings>(),
  completedAt: timestamp('completed_at'),
  nextCheckAt: timestamp('next_check_at').notNull().defaultNow(),
  leaseUntil: timestamp('lease_until'),
  error: text('error'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => [
  index('texture_generation_user_id_idx').on(table.userId),
  index('texture_generation_user_method_created_idx').on(table.userId, table.method, table.createdAt),
  index('texture_generation_pending_idx').on(table.status, table.nextCheckAt),
]);
