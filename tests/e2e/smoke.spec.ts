import { expect, test } from "@playwright/test";

test.describe("Phase 10 E2E Smoke & Production Readiness", () => {
  test("serves dark-mode-only landing page with security headers and zero console errors", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    const response = await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(response).not.toBeNull();
    expect(response?.status()).toBe(200);

    const headers = response?.headers() ?? {};
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["content-security-policy"]).toContain("default-src 'self'");

    const isDarkRoot = await page.evaluate(() =>
      document.documentElement.classList.contains("dark")
    );
    expect(isDarkRoot).toBe(true);

    const bodyBg = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor
    );
    expect(bodyBg).not.toBe("rgb(255, 255, 255)");

    await expect(
      page.getByRole("heading", { name: /Get Roasted by AI/i })
    ).toBeVisible();

    const themeButtons = await page
      .getByRole("button", { name: /theme|light mode|dark mode/i })
      .count();
    expect(themeButtons).toBe(0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("renders primary public routes cleanly and displays custom 404 fallback", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    const routes: Array<{ path: string; expectedText: RegExp }> = [
      { path: "/arena", expectedText: /Public Roast Arena/i },
      { path: "/battles", expectedText: /Roast Battles/i },
      { path: "/leaderboard", expectedText: /Leaderboard/i },
      { path: "/generate", expectedText: /AI Roast Generator/i },
      { path: "/sign-in", expectedText: /Sign in to AI Roast Battle/i },
      { path: "/sign-up", expectedText: /Create your roaster handle/i },
    ];

    for (const route of routes) {
      const res = await page.goto(route.path, {
        waitUntil: "domcontentloaded",
      });
      expect(res?.status()).toBe(200);
      await expect(page.getByText(route.expectedText).first()).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);

    const notFoundRes = await page.goto("/phase10-nonexistent-page-check", {
      waitUntil: "domcontentloaded",
    });
    expect(notFoundRes?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: /404 — Page Roasted Into Ash/i })
    ).toBeVisible();
  });

  test("enforces auth guards, malformed JSON 400s, health check, robots, and sitemap", async ({
    request,
  }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsBody = await robotsRes.text();
    expect(robotsBody).toContain("Disallow: /admin/");
    expect(robotsBody).toContain("Disallow: /api/");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapBody = await sitemapRes.text();
    expect(sitemapBody).toContain("/arena");
    expect(sitemapBody).toContain("/battles");
    expect(sitemapBody).toContain("/leaderboard");

    const healthRes = await request.get("/api/health");
    expect([200, 503]).toContain(healthRes.status());
    const healthJson = (await healthRes.json()) as {
      data?: {
        status?: string;
        database?: { status?: string };
        config?: Record<string, boolean>;
      };
    };
    expect(healthJson.data?.status).toMatch(/^(ok|degraded)$/);
    expect(healthJson.data?.database?.status).toMatch(/^(up|down)$/);
    expect(typeof healthJson.data?.config?.authSecretConfigured).toBe("boolean");

    const unauthMe = await request.get("/api/profiles/me");
    expect(unauthMe.status()).toBe(401);

    const unauthVotes = await request.post("/api/votes", {
      data: { targetType: "roast", targetId: "invalid", reaction: "fire" },
    });
    expect(unauthVotes.status()).toBe(401);

    const unauthAdmin = await request.get("/api/admin/reports");
    expect(unauthAdmin.status()).toBe(401);

    const invalidJsonRes = await request.post("/api/auth/register", {
      headers: { "Content-Type": "application/json" },
      data: Buffer.from("{broken-json", "utf8"),
    });
    expect(invalidJsonRes.status()).toBe(400);
    const invalidJsonBody = (await invalidJsonRes.json()) as {
      error?: { code?: string };
    };
    expect(invalidJsonBody.error?.code).toBe("INVALID_JSON");
  });

  test("redirects unauthenticated users from protected pages and avoids mobile overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const protectedPath of ["/profile", "/settings", "/admin/moderation"]) {
      await page.goto(protectedPath, { waitUntil: "domcontentloaded" });
      expect(page.url()).toContain("/sign-in");
    }

    for (const publicPath of ["/", "/arena", "/battles"]) {
      await page.goto(publicPath, { waitUntil: "domcontentloaded" });
      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(hasOverflow).toBe(false);
    }
  });
});
