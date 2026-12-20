# Accstall Cookie Converter

Browser-only cookie format converter. Paste a dump, auto-detect the source, inspect expiry flags, and emit one of nine targets.

**Live demo:** [accstall.com/en/tools/cookie-converter](https://accstall.com/en/tools/cookie-converter)

## Privacy contract

1. **Runs in the browser.** Parse and convert in JavaScript. The paste is not sent to a backend, logged, or written to `localStorage` / `sessionStorage` / IndexedDB.
2. **No inject.** This tool never calls `document.cookie`, never talks to a browser profile API, and never opens a target site with the dump.
3. **Downloads are plaintext.** Delete them after import.
4. Size cap: 512 KiB. Over cap → empty result + “too large”.
5. The Cookie request-header target is **lossy** (name/value only).

AdsPower vs GoLogin:

- **AdsPower** uses `expires` (`0` if session). No `expirationDate`, no `url`.
- **GoLogin** requires `url` and uses `expirationDate`.

Mixing those fields breaks imports.

## Run locally

Open `index.html` in a browser. No build step.

```
npm test
```

Supported detect/write formats: Netscape, Playwright, Puppeteer, Selenium, Cookie-Editor / EditThisCookie, Set-Cookie, Cookie header, HAR `cookies[]`, GoLogin, AdsPower.

## Sister tools — Accstall Operator Toolkit

| Tool | What it does | Live Tool |
| --- | --- | --- |
| **[Browser Fingerprint Checker](https://github.com/Accstall/accstall-fingerprint-checker)** | Audit IP-timezone sync, WebRTC UDP leaks, WebDriver flags & WebGL/OS consistency. | [accstall.com/en/tools/browser-fingerprint-checker](https://accstall.com/en/tools/browser-fingerprint-checker) |
| **[Session Cookie Checker](https://github.com/Accstall/accstall-cookie-checker)** | Verify mandatory auth keys (`sessionid`, `c_user+xs`, `auth_token`) & Unix expiry across 6 platforms. | [accstall.com/en/tools/cookie-checker](https://accstall.com/en/tools/cookie-checker) |
| **[Cookie Converter](https://github.com/Accstall/accstall-cookie-converter)** | Detect and convert 10 cookie formats (Netscape, Playwright, AdsPower, GoLogin, HAR). | [accstall.com/en/tools/cookie-converter](https://accstall.com/en/tools/cookie-converter) |
| **[Anti-Detect Bulk Import Builder](https://github.com/Accstall/accstall-antidetect-import-generator)** | Merge up to 2,000 combo lines, JSON cookies, 2FA seeds & proxies into AdsPower/Dolphin/GoLogin/GeeLark CSVs. | [accstall.com/en/tools/antidetect-import-generator](https://accstall.com/en/tools/antidetect-import-generator) |
| **[Account Line Parser](https://github.com/Accstall/accstall-account-line-parser)** | Split up to 50,000 `login:pass:mail:2fa:[cookie]` lines & export CSV/JSON/Bitwarden/KeePassXC. | [accstall.com/en/tools/account-line-parser](https://accstall.com/en/tools/account-line-parser) |
| **[2FA Code Generator](https://github.com/Accstall/accstall-2fa-generator)** | Generate drift-corrected 6-digit RFC 6238 TOTP codes from any Base32 secret or `otpauth://` URI. | [accstall.com/en/tools/2fa-generator](https://accstall.com/en/tools/2fa-generator) |

Full toolkit hub: **[accstall.com/en/tools](https://accstall.com/en/tools)** ([Türkçe](https://accstall.com/tr/tools))
## License

MIT

