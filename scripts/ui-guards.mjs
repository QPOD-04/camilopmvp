import { chromium } from "playwright"
import fs from "fs"

const base = "http://127.0.0.1:43123"
const shots = "/tmp/cadence-shots"
fs.mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({ headless: true })

const anon = await browser.newPage()
await anon.goto(`${base}/admin`)
await anon.waitForURL("**/login**")
if (!anon.url().includes("/login")) throw new Error("admin should redirect when logged out")
await anon.goto(`${base}/dashboard`)
await anon.waitForURL("**/login**")
await anon.close()

const email = `guard.${Date.now()}@example.com`
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
await page.goto(`${base}/signup`)
await page.fill('input[name="name"]', "Guard User")
await page.fill('input[name="email"]', email)
await page.fill('input[name="company"]', "Northglass")
await page.fill('input[name="password"]', "test-pass-123")
await page.getByRole("button", { name: "Create account" }).click()
await page.waitForURL("**/onboarding")
await page.screenshot({ path: `${shots}/12-mobile-onboarding.png`, fullPage: true })
await page.goto(`${base}/admin`)
await page.getByRole("heading", { name: "Admin only" }).waitFor()
await page.goto(`${base}/dashboard`)
await page.getByText("No campaigns yet").waitFor()
await page.screenshot({ path: `${shots}/13-mobile-empty-dashboard.png`, fullPage: true })
await page.goto(`${base}/creators`)
await page.getByText("creators match").waitFor()
await page.screenshot({ path: `${shots}/14-mobile-creators.png`, fullPage: false })
console.log("guard checks passed")
await browser.close()
