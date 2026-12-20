import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const navigation = read('../src/components/Navigation.tsx')
const app = read('../src/App.tsx')
assert.match(navigation, /YOGA & PILATES/)
assert.match(navigation, /label: 'Hướng dẫn viên'/)
assert.match(app, /'Hướng dẫn viên':/)
assert.doesNotMatch(read('../src/pages/Login.tsx'), /QA-GYM|FIDO2|biometric/)
assert.match(read('../src/App.css'), /--qa-primary: var\(--warm-accent\)/)
assert.match(read('../src/warm-theme.css'), /--warm-bg: #F7F3EC/)
assert.match(read('../src/warm-theme.css'), /--warm-accent: #D9B7A5/)

const config = JSON.parse(read('../../Mobile/app.json')).expo
assert.equal(config.name, 'Yoga & Pilates')
assert.equal(config.android.package, 'com.hoang.quanlyphonggym')
for (const path of [config.icon, config.ios.icon, config.web.favicon,
  config.android.adaptiveIcon.foregroundImage, config.android.adaptiveIcon.monochromeImage]) {
  assert.ok(existsSync(new URL(`../../Mobile/${path}`, import.meta.url)), path)
}
assert.match(read('../../Mobile/src/app/order-payment.tsx'), /QAGYM DH/)
assert.match(read('../../Mobile/src/lib/account-api.ts'), /qa-gym-api-token-v1/)
assert.match(read('../../Mobile/src/app/index.tsx'), /ClassPreview/)
assert.match(read('../../Mobile/src/app/package-detail.tsx'), /<ClassPreview/)
assert.doesNotMatch(read('../../Mobile/src/app/login.tsx'), /SocialButtons|handleBiometricLogin/)
console.log('Yoga branding, navigation, assets and compatibility checks passed')
