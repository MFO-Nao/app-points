import { expect, test, type APIRequestContext } from "@playwright/test";

// Reads width and height from a PNG header (IHDR chunk).
async function pngSize(request: APIRequestContext, url: string) {
  const response = await request.get(url);
  expect(response.ok(), `${url} should respond`).toBe(true);
  expect(response.headers()["content-type"]).toContain("image/png");
  const body = await response.body();
  return { width: body.readUInt32BE(16), height: body.readUInt32BE(20) };
}

test("manifest makes the app installable as Éclo in standalone mode", async ({ page, request }) => {
  await page.goto("/");
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(manifestHref).toBeTruthy();

  const response = await request.get(manifestHref!);
  expect(response.ok()).toBe(true);
  const manifest = await response.json();

  expect(manifest.name).toBe("Éclo");
  expect(manifest.short_name).toBe("Éclo");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");

  const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
  expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));

  for (const icon of manifest.icons as { src: string; sizes: string }[]) {
    const [width, height] = icon.sizes.split("x").map(Number);
    expect(await pngSize(request, icon.src)).toEqual({ width, height });
  }
});

test("iPhone home screen gets the app name, icon and standalone mode", async ({
  page,
  request,
}) => {
  await page.goto("/");

  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute(
    "content",
    "Éclo",
  );
  await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute(
    "content",
    "yes",
  );

  const appleIcon = page.locator('link[rel="apple-touch-icon"]');
  await expect(appleIcon).toHaveAttribute("sizes", "180x180");
  const href = await appleIcon.getAttribute("href");
  expect(await pngSize(request, href!)).toEqual({ width: 180, height: 180 });
});
