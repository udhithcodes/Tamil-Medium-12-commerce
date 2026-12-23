import { test, expect } from "@playwright/test";

test.describe("AI Study Companion E2E Student Journey", () => {
  test("Landing page renders key sections and navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("AI Study Companion").first()).toBeVisible();
    await expect(page.getByText("How AI Study Companion Works")).toBeVisible();
    await expect(page.getByText("Subject-Specific AI Engines")).toBeVisible();
    await expect(page.getByText("Frequently Asked Questions")).toBeVisible();
  });

  test("Full student registration, under-18 parental consent gate, and dashboard flow", async ({
    page,
  }) => {
    const uniqueEmail = `student-${Date.now()}@example.com`;
    await page.goto("/register");
    await page.getByPlaceholder("Karthik Subramanian").fill("Anitha Devi");
    await page.getByPlaceholder("student@example.com").fill(uniqueEmail);
    await page.getByPlaceholder("Create a strong password").fill("SecurePass123!");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await page.waitForURL("**/onboarding");
    await page.getByPlaceholder("Parent full name").fill("Ramesh Kumar");
    await page.getByPlaceholder("parent@example.com").fill("parent@example.com");

    // Select first subject button
    await page.locator("button", { hasText: "Commerce" }).first().click();
    await page.getByRole("button", { name: /Complete Setup/i }).click();

    // Under-18 consent gate should appear
    await expect(
      page.getByText("Parental Consent Verification Required")
    ).toBeVisible();

    const approveBtn = page.getByRole("button", {
      name: /Parent: Verify & Approve Account/i,
    });
    if (await approveBtn.isVisible()) {
      await approveBtn.click();
      await page.waitForURL("**/dashboard");
      await expect(page.getByText(/Welcome back, Anitha Devi/i)).toBeVisible();
    }
  });
});
