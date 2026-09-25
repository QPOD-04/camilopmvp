import { chromium } from "playwright"

const base = "http://127.0.0.1:43123"
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
await page.goto(`${base}/signup?type=creator`)
await page.fill('input[name="email"]', "imported.claim.e2e@example.com")
await page.fill('input[name="password"]', "test-pass-123")
await page.fill('input[name="confirm"]', "test-pass-123")
await page.getByRole("button", { name: "Create creator account" }).click()
await page.waitForURL("**/creator/onboarding**", { timeout: 20000 })
await page.getByLabel("Full name").fill("Imported Claim Test")
await page.getByRole("button", { name: "Continue" }).click()
await page.getByRole("button", { name: "Save progress" }).click()
await page.waitForTimeout(1500)
await browser.close()
console.log("e2e-claim: signup saved")
