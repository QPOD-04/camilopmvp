import { chromium } from "playwright"
import fs from "fs"
import { assertSafeTarget, testPassword } from "./e2e-guard.mjs"

assertSafeTarget()

const base = "http://127.0.0.1:43123"
const shots = "/tmp/camilot-shots"
fs.mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({ headless: true })

const anon = await browser.newPage()
await anon.goto(`${base}/admin`)
await anon.waitForURL("**/login**")
if (!anon.url().includes("/login")) throw new Error("admin should redirect when logged out")
await anon.goto(`${base}/brand/dashboard`)
await anon.waitForURL("**/login**")
await anon.goto(`${base}/creator/dashboard`)
await anon.waitForURL("**/login**")
await anon.close()

const email = `guard.${Date.now()}@example.com`
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
await page.goto(`${base}/signup?type=brand`)
await page.fill('input[name="email"]', email)
await page.fill('input[name="password"]', testPassword)
await page.fill('input[name="confirm"]', testPassword)
await page.getByRole("button", { name: "Create brand account" }).click()
await page.waitForURL("**/brand/onboarding**")
await page.screenshot({ path: `${shots}/12-mobile-onboarding.png`, fullPage: true })
await page.goto(`${base}/admin`)
await page.waitForURL("**/brand/**")
await page.goto(`${base}/creator/dashboard`)
await page.waitForURL("**/brand/**")
console.log("guard checks passed")
await browser.close()
