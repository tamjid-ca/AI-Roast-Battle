import { z } from "zod";

export const socialCursorQuerySchema = z.object({
  cursor: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(30).default(20),
});

export const notificationsQuerySchema = z.object({
  filter: z.enum(["all", "unread"]).default("all"),
  cursor: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(30).default(20),
});

export const markNotificationsReadSchema = z
  .object({
    markAll: z.boolean().optional(),
    notificationIds: z.array(z.string().trim().min(1)).max(50).optional(),
  })
  .refine(
    (value) =>
      value.markAll === true ||
      Boolean(value.notificationIds && value.notificationIds.length > 0),
    {
      message: "Provide markAll: true or at least one notification ID",
    }
  );

export const arenaRevengeSchema = z
  .object({
    action: z.enum(["accept_loss", "revenge_roast"]),
    content: z
      .string()
      .trim()
      .max(360, "Revenge roast cannot exceed 360 characters")
      .optional(),
    targetRoastId: z.string().trim().optional(),
  })
  .superRefine((value, ctx) => {
    if (
      value.action === "revenge_roast" &&
      (!value.content || value.content.length < 10)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Revenge roast must be at least 10 characters long",
        path: ["content"],
      });
    }
  });

export type SocialCursorQuery = z.infer<typeof socialCursorQuerySchema>;
export type NotificationsQuery = z.infer<typeof notificationsQuerySchema>;
export type MarkNotificationsReadInput = z.infer<
  typeof markNotificationsReadSchema
>;
export type ArenaRevengeInput = z.infer<typeof arenaRevengeSchema>;
