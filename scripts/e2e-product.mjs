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
const brandEmail = `brand.prod.${stamp}@example.com`
const creatorEmail = `creator.prod.${stamp}@example.com`

const browser = await chromium.launch({ headless: true })

const brand = await browser.newPage({ viewport: { width: 1280, height: 800 } })
await brand.goto(`${base}/signup?type=brand`)
await brand.fill('input[name="email"]', brandEmail)
await brand.fill('input[name="password"]', testPassword)
await brand.fill('input[name="confirm"]', testPassword)
await brand.getByRole("button", { name: "Create brand account" }).click()
await brand.waitForURL("**/brand/onboarding**", { timeout: 20000 })
if (await brand.getByLabel("Contact name").count()) {
  await brand.getByRole("button", { name: "Continue" }).click()
}
await brand.getByLabel("Company / brand name").waitFor({ timeout: 20000 })
await brand.getByLabel("Company / brand name").fill("Northglass Product")
await brand.getByRole("button", { name: "Continue" }).click()
await brand.getByRole("button", { name: "Continue" }).click()
await brand.getByRole("button", { name: "Continue" }).click()
await brand.getByRole("button", { name: "Finish and open dashboard" }).click()
await brand.waitForURL("**/brand/dashboard**", { timeout: 20000 })

await brand.goto(`${base}/brand/campaigns/new`)
await brand.getByRole("heading", { name: "Create a campaign" }).waitFor()
await brand.getByPlaceholder("India founder launch").fill("India founder launch")
await brand.getByRole("button", { name: "Save draft" }).click()
await brand.waitForURL((url) => /\/brand\/campaigns\/[0-9a-f-]{8,}$/i.test(url.pathname), { timeout: 20000 })
await brand.getByText("Next:").waitFor()

const generate = brand.getByRole("button", { name: "Generate strategy" })
if (await generate.count()) {
  await generate.first().click()
  await brand.getByRole("button", { name: "Approve strategy" }).waitFor({ timeout: 25000 })
  await brand.getByRole("button", { name: "Approve strategy" }).click()
  await brand.getByText("Approved").waitFor({ timeout: 25000 })
}

await brand.goto(`${base}/brand/creators`)
await brand.waitForURL("**/brand/creators**")
await brand.getByRole("button", { name: "Filter" }).waitFor({ timeout: 20000 })
const shortlist = brand.getByRole("button", { name: "Shortlist" }).first()
if (await shortlist.count()) await shortlist.click()
await brand.goto(`${base}/brand/affiliate`)
await brand.waitForURL("**/brand/affiliate**")
await brand.getByText(/affiliate/i).first().waitFor()
await brand.goto(`${base}/brand/clipping`)
await brand.waitForURL("**/brand/clipping**")
await brand.getByRole("button", { name: "Create job" }).waitFor()
await brand.getByLabel("Title").fill("Launch teaser clips")
await brand.getByLabel("Payout").fill("2500")
await brand.getByRole("button", { name: "Create job" }).click()
await brand.getByText("Launch teaser clips").waitFor({ timeout: 20000 })
await brand.close()

const creator = await browser.newPage({ viewport: { width: 390, height: 844 } })
await creator.goto(`${base}/signup?type=creator`)
await creator.fill('input[name="email"]', creatorEmail)
await creator.fill('input[name="password"]', testPassword)
await creator.fill('input[name="confirm"]', testPassword)
await creator.getByRole("button", { name: "Create creator account" }).click()
await creator.waitForURL("**/creator/onboarding**", { timeout: 20000 })
await creator.getByLabel("Full name").fill("Ria Product")
await creator.getByLabel("Display name").fill("ria.product")
await creator.getByRole("button", { name: "Continue" }).click()
await creator.locator("label", { hasText: "Instagram" }).locator('input[type="checkbox"]').check()
await creator.getByLabel("Handle").fill("ria.product")
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByRole("button", { name: "Continue" }).click()
await creator.getByRole("button", { name: "Finish and open dashboard" }).click()
await creator.waitForURL("**/creator/dashboard**", { timeout: 20000 })
await creator.goto(`${base}/creator/discover`)
await creator.getByRole("heading", { name: "Campaign opportunities", exact: true }).waitFor()
await creator.goto(`${base}/creator/clipping`)
await creator.getByRole("heading", { name: "Clipping", exact: true }).waitFor()
const apply = creator.getByRole("button", { name: "Apply" }).first()
if (await apply.count()) {
  await apply.click()
  await creator.getByText(/applied|Apply/i).first().waitFor({ timeout: 15000 })
}
await creator.close()

const admin = await browser.newPage()
await admin.goto(`${base}/login`)
await admin.fill('input[name="email"]', adminEmail())
await admin.fill('input[name="password"]', adminPassword())
await admin.getByRole("button", { name: "Log in" }).click()
await admin.waitForURL(/\/(admin|dashboard|brand)/, { timeout: 20000 })
await admin.goto(`${base}/admin/campaigns`)
await admin.getByRole("heading", { name: "Campaigns" }).waitFor()
await admin.goto(`${base}/admin/ai`)
await admin.getByRole("heading", { name: "AI" }).waitFor()
await admin.goto(`${base}/admin/creators/merges`)
await admin.getByRole("heading", { name: "Potential duplicates" }).waitFor()
await admin.close()

await browser.close()
console.log("e2e-product: ok")
