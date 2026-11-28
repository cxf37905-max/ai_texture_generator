import { z } from 'zod';

const integer = z.number().int().nonnegative();

export const preparedModelSchema = z.object({
  version: z.literal(2),
  meshes: z
    .array(
      z.object({
        name: z.string(),
        materialSlots: z.array(z.boolean()).min(1),
        attributes: z.array(
          z.object({
            name: z.string(),
            itemSize: integer.min(1).max(4),
            normalized: z.boolean(),
            offset: integer,
            length: integer,
            byteLength: integer,
          })
        ),
        indices: z.object({
          offset: integer,
          length: integer,
          byteLength: integer,
          stride: z.union([z.literal(2), z.literal(4)]),
        }),
        groups: z.array(
          z.object({
            start: integer,
            count: integer,
            materialIndex: integer.optional(),
          })
        ),
        bounds: z.object({
          box: z.tuple([
            z.number(),
            z.number(),
            z.number(),
            z.number(),
            z.number(),
            z.number(),
          ]),
          sphere: z.tuple([z.number(), z.number(), z.number(), z.number()]),
        }),
      })
    )
    .min(1),
});

export type PreparedModelMetadata = z.infer<typeof preparedModelSchema>;
