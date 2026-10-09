import { chromium } from "playwright"
import fs from "fs"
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
const shots = "/tmp/camilot-shots"
fs.mkdirSync(shots, { recursive: true })
const email = `priya.${Date.now()}@example.com`
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on("pageerror", (error) => errors.push(String(error)))

async function shot(name) {
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
}

try {
  await page.goto(base)
  await shot("01-landing")
  await page.getByRole("link", { name: "Privacy" }).click()
  await page.getByText("Policy content will be added before public launch.").waitFor({ timeout: 15000 })

  await page.goto(`${base}/signup`)
  await page.fill('input[name="name"]', "Priya Shah")
  await page.fill('input[name="email"]', email)
  await page.fill('input[name="company"]', "Northglass")
  await page.fill('input[name="password"]', testPassword)
  const kept = await page.inputValue('input[name="name"]')
  if (kept !== "Priya Shah") throw new Error(`name cleared, got ${kept}`)
  await page.getByRole("button", { name: "Create account" }).click()
  await page.waitForURL("**/onboarding", { timeout: 20000 })
  await page.waitForLoadState("networkidle")
  await shot("02-onboarding")

  await page.fill('textarea[name="manual"]', "Northglass makes a mineral SPF serum for women in India. It costs ₹899 and is meant to sit under makeup.")
  await page.getByRole("button", { name: "Build a brand profile" }).click()
  await page.getByRole("heading", { name: "Check what we found" }).waitFor({ timeout: 20000 })
  const category = await page.locator('input[placeholder="Not identified"]').nth(2).inputValue().catch(() => "")
  await shot("03-profile")
  await page.getByRole("button", { name: "Continue to campaign" }).click()
  await page.waitForURL("**/setup", { timeout: 20000 })
  await shot("04-wizard")

  await page.getByRole("button", { name: /Product launch Concentrate/ }).click()
  await page.fill("textarea", "Usable launch videos")
  await page.getByRole("button", { name: "Continue" }).click()
  await page.selectOption("select", "India")
  await page.getByRole("button", { name: "25-34" }).click()
  await page.getByRole("button", { name: "Women", exact: true }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByRole("button", { name: "INR" }).click()
  await page.locator('input[placeholder="500000"]').fill("800000")
  await page.getByRole("button", { name: "No, recommend the number" }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByRole("button", { name: "Generate strategy" }).click()
  await page.waitForURL("**/strategy", { timeout: 30000 })
  await page.getByRole("heading", { name: "Why this strategy?" }).waitFor()
  const strategyText = await page.locator("body").innerText()
  if (!/Northglass|serum|SPF/i.test(strategyText)) throw new Error("strategy missing brand specifics")
  if (!strategyText.includes("7 days")) throw new Error("timeline missing")
  await shot("05-strategy")

  await page.getByRole("link", { name: "See creators" }).click()
  await page.waitForURL("**/creators")
  const shortlist = page.getByRole("button", { name: "Shortlist", exact: true })
  await shortlist.nth(0).click()
  await page.getByText("10 credits").waitFor({ timeout: 15000 })
  await shortlist.nth(0).click()
  await page.getByText("20 credits").waitFor({ timeout: 15000 })
  await shot("06-shortlist")
  await page.getByRole("button", { name: "Activate shortlist" }).click()
  await page.getByRole("button", { name: "Confirm and use credits" }).click()
  await page.getByText("80 remaining").waitFor({ timeout: 15000 })
  await shot("07-activated")

  await page.goto(page.url().replace(/\/creators$/, ""))
  await page.getByRole("button", { name: "Request a specialist" }).click()
  await page.fill('input[name="deadline"]', "2026-10-20")
  await page.fill('textarea[name="requirements"]', "Please handle outreach and negotiation.")
  await page.getByRole("button", { name: "Submit request" }).click()
  await page.getByText("new").waitFor({ timeout: 15000 })
  await shot("08-workspace")

  await page.goto(`${base}/credits`)
  const credits = await page.locator("body").innerText()
  if (!credits.includes("80")) throw new Error("credits page missing 80")
  await shot("09-credits")

  await page.goto(`${base}/login`)
  // still logged in, proxy redirects to dashboard. Log out first.
  if (!page.url().includes("/login")) {
    await page.getByRole("button", { name: "Log out" }).click()
    await page.waitForURL(base + "/", { timeout: 15000 })
  }
  await page.goto(`${base}/login`)
  await page.fill('input[name="email"]', adminEmail())
  await page.fill('input[name="password"]', adminPassword())
  await page.getByRole("button", { name: "Log in" }).click()
  await page.waitForURL("**/dashboard", { timeout: 20000 })
  await page.goto(`${base}/admin/requests`)
  await page.getByText(email).waitFor({ timeout: 15000 })
  await shot("10-admin-request")

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobile.goto(base)
  await mobile.screenshot({ path: `${shots}/11-mobile-landing.png`, fullPage: true })
  await mobile.close()

  console.log("UI flow passed", email, "categoryField", category)
  if (errors.length) console.log("page errors", errors)
} catch (error) {
  await shot("error")
  console.error("UI flow failed", error)
  console.error("url", page.url())
  console.error("page errors", errors)
  process.exitCode = 1
} finally {
  await browser.close()
}
