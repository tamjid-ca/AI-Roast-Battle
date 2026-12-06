import { describe, expect, it } from "vitest";
import {
  arenaRevengeSchema,
  markNotificationsReadSchema,
  notificationsQuerySchema,
  socialCursorQuerySchema,
} from "@/validators/social";

describe("Phase 8 Social, Notification & Revenge Validators", () => {
  it("validates social pagination and notification query parameters", () => {
    expect(socialCursorQuerySchema.parse({})).toEqual({
      limit: 20,
    });
    expect(socialCursorQuerySchema.safeParse({ limit: 50 }).success).toBe(
      false
    );

    expect(notificationsQuerySchema.parse({})).toEqual({
      filter: "all",
      limit: 20,
    });
    expect(
      notificationsQuerySchema.safeParse({ filter: "unread", limit: 10 })
        .success
    ).toBe(true);
    expect(
      notificationsQuerySchema.safeParse({ filter: "archived" }).success
    ).toBe(false);
  });

  it("enforces read target selection on markNotificationsReadSchema", () => {
    expect(markNotificationsReadSchema.safeParse({}).success).toBe(false);
    expect(
      markNotificationsReadSchema.safeParse({ notificationIds: [] }).success
    ).toBe(false);
    expect(markNotificationsReadSchema.safeParse({ markAll: true }).success).toBe(
      true
    );
    expect(
      markNotificationsReadSchema.safeParse({
        notificationIds: ["66f1b2c3d4e5f6a7b8c9d0e1"],
      }).success
    ).toBe(true);
  });

  it("validates Hot Seat accept_loss and revenge_roast actions", () => {
    expect(
      arenaRevengeSchema.safeParse({ action: "accept_loss" }).success
    ).toBe(true);

    expect(
      arenaRevengeSchema.safeParse({
        action: "revenge_roast",
        content: "Too short",
      }).success
    ).toBe(false);

    expect(
      arenaRevengeSchema.safeParse({
        action: "revenge_roast",
        content: "Your comebacks age slower than your npm dependencies.",
      }).success
    ).toBe(true);
  });
});
