import { expect, test } from "@playwright/test";

test("Vim keys in the body editor, with app shortcuts still working", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("combobox", { name: "Editor keys" }).selectOption("vim");
  await settings.getByRole("button", { name: "Done" }).click();

  await page.getByRole("button", { name: "New request", exact: true }).click();
  await page.getByRole("combobox", { name: "Method" }).fill("POST");
  await page.getByRole("textbox", { name: "URL" }).fill("http://localhost/echo");
  await page
    .getByRole("tablist", { name: "Request parts" })
    .getByRole("tab", { name: /^Body/ })
    .click();
  await page.getByRole("combobox", { name: "Body type" }).selectOption("text");
  const editor = page.getByLabel("Request body");
  await editor.click();
  await expect(page.getByText("--NORMAL--")).toBeVisible();

  await page.keyboard.type("ihello vim");
  await expect(page.getByText("--INSERT--")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("--NORMAL--")).toBeVisible();
  await page.keyboard.type("0x");
  await expect(editor.locator(".cm-line")).toHaveText(["ello vim"]);

  await page.keyboard.press("ControlOrMeta+Enter");
  const response = page.getByRole("region", { name: "Response" });
  await expect(response.getByText("200 OK")).toBeVisible();
  await expect(response.getByLabel("Response body")).toContainText("ello vim");
});
