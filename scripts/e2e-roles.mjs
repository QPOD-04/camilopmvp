import { chromium } from "playwright"
import { assertSafeTarget, testPassword } from "./e2e-guard.mjs"

assertSafeTarget()

function adminEmail() {
  const value = process.env.E2E_ADMIN_EMAIL
  if (!value) throw new Error("Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run the admin steps.")
  return value
}
function adminPassword() {
  const value = process.env.E2E_ADMIN_PASSWORD
  if (!value) throw new Error("Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run the admin steps.")
  return value
}

const base = "http://127.0.0.1:43123"
const stamp = Date.now()
const brandEmail = `brand.e2e.${stamp}@example.com`
const creatorEmail = `creator.e2e.${stamp}@example.com`

const browser = await chromium.launch({ headless: true })

async function expectLogin(path) {
  const page = await browser.newPage()
  await page.goto(`${base}${path}`)
  await page.waitForURL("**/login**")
  if (!page.url().includes("/login")) throw new Error(`${path} should require login`)
  await page.close()
}

await expectLogin("/admin")
await expectLogin("/brand/dashboard")
await expectLogin("/creator/dashboard")

const brand = await browser.newPage({ viewport: { width: 390, height: 844 } })
await brand.goto(`${base}/signup?type=brand`)
await brand.getByRole("heading", { name: "Create a brand account" }).waitFor()
await brand.fill('input[name="email"]', brandEmail)
await brand.fill('input[name="password"]', testPassword)
await brand.fill('input[name="confirm"]', testPassword)
await brand.getByRole("button", { name: "Create brand account" }).click()
await brand.waitForURL("**/brand/onboarding**", { timeout: 20000 })

if (await brand.getByLabel("Contact name").count()) {
  await brand.getByRole("button", { name: "Continue" }).click()
}
await brand.getByLabel("Company / brand name").waitFor({ timeout: 20000 })
await brand.getByLabel("Company / brand name").fill("Northglass E2E")
await brand.getByRole("button", { name: "Continue" }).click()
await brand.getByRole("button", { name: "Continue" }).click()
await brand.getByRole("button", { name: "Continue" }).click()
await brand.getByRole("button", { name: "Finish and open dashboard" }).click()
await brand.waitForURL("**/brand/dashboard**", { timeout: 20000 })
await brand.getByText("No campaigns yet.").waitFor()

await brand.goto(`${base}/creator/dashboard`)
await brand.waitForURL("**/brand/**")
await brand.goto(`${base}/admin`)
await brand.waitForURL("**/brand/**")
await brand.reload()
if (!brand.url().includes("/brand/")) throw new Error("brand session should persist")

await brand.goto(`${base}/brand/settings`)
await brand.getByRole("button", { name: "Sign out" }).click()
await brand.waitForURL("**/login**")
await brand.goto(`${base}/brand/dashboard`)
await brand.waitForURL("**/login**")
await brand.close()

const creator = await browser.newPage({ viewport: { width: 1280, height: 800 } })
await creator.goto(`${base}/signup?type=creator`)
await creator.getByRole("heading", { name: "Create a creator account" }).waitFor()
await creator.fill('input[name="email"]', creatorEmail)
await creator.fill('input[name="password"]', testPassword)
await creator.fill('input[name="confirm"]', testPassword)
await creator.getByRole("button", { name: "Create creator account" }).click()
await creator.waitForURL("**/creator/onboarding**", { timeout: 20000 })
await creator.getByLabel("Full name").fill("Ria Kapoor")
await creator.getByLabel("Display name").fill("ria.kapoor")
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByText("Instagram").waitFor()
await creator.locator("label", { hasText: "Instagram" }).locator('input[type="checkbox"]').check()
await creator.getByLabel("Handle").fill("ria.kapoor")
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByRole("button", { name: "Finish and open dashboard" }).click()
await creator.waitForURL("**/creator/dashboard**", { timeout: 20000 })
await creator.getByText("No campaign opportunities yet.").waitFor()

await creator.goto(`${base}/brand/dashboard`)
await creator.waitForURL("**/creator/**")
await creator.goto(`${base}/admin`)
await creator.waitForURL("**/creator/**")
await creator.reload()
if (!creator.url().includes("/creator/")) throw new Error("creator session should persist")
await creator.close()

const admin = await browser.newPage()
await admin.goto(`${base}/login`)
await admin.fill('input[name="email"]', adminEmail())
await admin.fill('input[name="password"]', adminPassword())
await admin.getByRole("button", { name: "Log in" }).click()
await admin.waitForURL(/\/(admin|dashboard|brand)/, { timeout: 20000 })
await admin.goto(`${base}/admin/creators`)
await admin.waitForURL("**/admin/creators**")
const blocked = await admin.getByRole("heading", { name: "Admin only" }).count()
if (blocked) throw new Error("admin should still reach creator database")
await admin.getByRole("heading", { name: /Creator/i }).first().waitFor({ timeout: 15000 })
await admin.close()

const forgot = await browser.newPage()
await forgot.goto(`${base}/forgot-password`)
await forgot.getByRole("heading", { name: "Reset your password" }).waitFor()
await forgot.close()

await browser.close()
console.log("e2e-roles: ok")
