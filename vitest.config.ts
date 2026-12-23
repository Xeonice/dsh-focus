import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'

const installedChrome =
  process.platform === 'darwin' && existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
const channel = process.env.KIJUN_BROWSER_CHANNEL ?? (installedChrome ? 'chrome' : undefined)

export default defineConfig({
  test: {
    projects: ['light', 'dark'].map((theme) => ({
      resolve: { alias: [{ find: /^@douglas-agent\/kijun$/, replacement: resolve('src/system/index.tsx') }] },
      optimizeDeps: { include: ['marked', 'lucide-react'] },
      plugins: [react(), storybookTest({ configDir: '.storybook', initialGlobals: { theme } })],
      test: {
        name: 'kijun-' + theme,
        browser: {
          enabled: true,
          headless: true,
          provider: playwright({ launchOptions: { channel } }),
          instances: [{ browser: 'chromium', viewport: { width: 1440, height: 900 } }],
        },
        maxWorkers: 3,
      },
    })),
  },
})
