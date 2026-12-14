// Runs the measuring page in desktop Chrome, muted (Playwright's --mute-audio), and prints it.
// Start server.mjs first.   node scripts/sample-measure/run.mjs [label] [cpu throttle] [port]
import { chromium } from '@playwright/test'

const [label = 'desktop', throttle = '1', port = '4180'] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  if (Number(throttle) > 1) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(throttle) })
  }
  await page.goto(`http://localhost:${port}/?auto&label=${encodeURIComponent(label)}`)
  await page.waitForFunction(() => 'measureResult' in window, null, { timeout: 600_000 })
  console.log(await page.locator('#out').textContent())
} finally {
  await browser.close()
}
