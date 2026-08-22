const MAX_BYTES = 512 * 1024;
const SS_OUT = { None: 'no_restriction', Lax: 'lax', Strict: 'strict' };
const SS_IN = {
  no_restriction: 'None',
  unspecified: 'Lax',
  lax: 'Lax',
  strict: 'Strict',
  none: 'None',
  Lax: 'Lax',
  Strict: 'Strict',
  None: 'None',
};

export function isSession(cookie) {
  const exp = cookie.expires;
  return exp == null || exp === -1;
}

export function canon(raw) {
  return {
    name: raw.name || '',
    value: raw.value || '',
    domain: raw.domain || '',
    path: raw.path || '/',
    httpOnly: !!raw.httpOnly,
    secure: !!raw.secure,
    sameSite: raw.sameSite || 'Lax',
    expires: isSession(raw) ? -1 : Number(raw.expires),
  };
}

export function fromJsonArray(list) {
  return list.map((item) => {
    let expires = -1;
    if (typeof item.expiry === 'number') {
      expires = item.expiry;
    } else if (typeof item.expirationDate === 'number') {
      expires = item.expirationDate;
    } else if (typeof item.expires === 'number') {
      expires = item.expires === 0 && item.session ? -1 : item.expires;
    } else if (typeof item.expires === 'string') {
      const parsed = Date.parse(item.expires);
      expires = Number.isNaN(parsed) ? -1 : Math.trunc(parsed / 1000);
    }
    return canon({
      name: item.name,
      value: item.value,
      domain: item.domain,
      path: item.path,
      httpOnly: item.httpOnly,
      secure: item.secure,
      sameSite: SS_IN[item.sameSite] || item.sameSite || 'Lax',
      expires,
    });
  });
}

export function parseNetscape(text) {
  const cookies = [];
  text.split(/\r?\n/).forEach((line) => {
    if (!line || (line.startsWith('#') && !line.startsWith('#HttpOnly_'))) return;
    const httpOnly = line.startsWith('#HttpOnly_');
    const body = httpOnly ? line.slice(10) : line;
    const parts = body.split('\t');
    if (parts.length < 7) return;
    const exp = Number(parts[4]);
    cookies.push(canon({
      domain: parts[0],
      path: parts[2],
      secure: parts[3] === 'TRUE',
      expires: exp === 0 ? -1 : exp,
      name: parts[5],
      value: parts.slice(6).join('\t'),
      httpOnly,
      sameSite: 'Lax',
    }));
  });
  return cookies;
}

export function parseSetCookie(text) {
  return text.split(/\r?\n/).filter(Boolean).map((line) => {
    const body = line.replace(/^Set-Cookie:\s*/i, '');
    const parts = body.split(';').map((p) => p.trim());
    const nv = parts[0].split('=');
    const cookie = {
      name: nv[0],
      value: nv.slice(1).join('='),
      path: '/',
      sameSite: 'Lax',
      expires: -1,
    };
    parts.slice(1).forEach((part) => {
      const lower = part.toLowerCase();
      if (lower === 'secure') cookie.secure = true;
      else if (lower === 'httponly') cookie.httpOnly = true;
      else if (lower.startsWith('domain=')) cookie.domain = part.slice(7);
      else if (lower.startsWith('path=')) cookie.path = part.slice(5);
      else if (lower.startsWith('expires=')) {
        const ms = Date.parse(part.slice(8));
        if (!Number.isNaN(ms)) cookie.expires = Math.trunc(ms / 1000);
      } else if (lower.startsWith('samesite=')) {
        cookie.sameSite = SS_IN[part.slice(9)] || part.slice(9);
      }
    });
    return canon(cookie);
  });
}

export function parseCookieHeader(text) {
  return text.replace(/^Cookie:\s*/i, '').split(';').map((part) => {
    const nv = part.trim().split('=');
    return canon({ name: nv[0], value: nv.slice(1).join('='), domain: '', path: '/', expires: -1 });
  }).filter((cookie) => cookie.name);
}

export function detect(text) {
  const trimmed = text.trim();
  if (!trimmed) return { format: '', cookies: [], lossy: false };
  if (/^# Netscape/i.test(trimmed) || /\tTRUE\t|\tFALSE\t/.test(trimmed)) {
    return { format: 'netscape', cookies: parseNetscape(trimmed), lossy: false };
  }
  if (/^Set-Cookie:/im.test(trimmed)) {
    return { format: 'set-cookie', cookies: parseSetCookie(trimmed), lossy: false };
  }
  if (/^Cookie:\s/i.test(trimmed) && trimmed.indexOf('{') === -1) {
    return { format: 'cookie-header', cookies: parseCookieHeader(trimmed), lossy: true };
  }

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { format: '', cookies: [], lossy: false, error: true };
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return { format: '', cookies: [], lossy: false, error: true };
  }

  const first = parsed[0] || {};
  if (first.url && (first.expirationDate !== undefined || first.session !== undefined)) {
    return { format: 'gologin', cookies: fromJsonArray(parsed), lossy: false };
  }
  if (first.expiry !== undefined && first.expires === undefined) {
    return { format: 'selenium', cookies: fromJsonArray(parsed), lossy: false };
  }
  if (first.expirationDate !== undefined && first.storeId !== undefined && !first.url) {
    return { format: 'extension', cookies: fromJsonArray(parsed), lossy: false };
  }
  if (typeof first.expires === 'string') {
    return { format: 'har', cookies: fromJsonArray(parsed), lossy: false };
  }
  if (first.session === true && first.expires === 0) {
    return { format: 'adspower', cookies: fromJsonArray(parsed), lossy: false };
  }
  if (first.session !== undefined && first.expires === -1) {
    return { format: 'puppeteer', cookies: fromJsonArray(parsed), lossy: false };
  }
  return { format: 'playwright', cookies: fromJsonArray(parsed), lossy: false };
}

export function toNetscape(cookies) {
  const lines = ['# Netscape HTTP Cookie File'];
  cookies.forEach((cookie) => {
    const includeSub = cookie.domain.startsWith('.') ? 'TRUE' : 'FALSE';
    const secure = cookie.secure ? 'TRUE' : 'FALSE';
    const exp = isSession(cookie) ? 0 : Math.trunc(cookie.expires);
    const prefix = cookie.httpOnly ? '#HttpOnly_' : '';
    lines.push([prefix + cookie.domain, includeSub, cookie.path, secure, String(exp), cookie.name, cookie.value].join('\t'));
  });
  return lines.join('\n');
}

export function toPuppeteer(cookies) {
  return JSON.stringify(cookies.map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    httpOnly: c.httpOnly,
    secure: c.secure,
    sameSite: c.sameSite,
    expires: isSession(c) ? -1 : c.expires,
    session: isSession(c),
  })), null, 2);
}

export function toPlaywright(cookies) {
  return JSON.stringify(cookies.map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    expires: isSession(c) ? -1 : c.expires,
    httpOnly: c.httpOnly,
    secure: c.secure,
    sameSite: c.sameSite,
  })), null, 2);
}

export function toSelenium(cookies) {
  return JSON.stringify(cookies.map((c) => {
    const row = {
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
      secure: c.secure,
      httpOnly: c.httpOnly,
      sameSite: c.sameSite,
    };
    if (!isSession(c)) row.expiry = Math.trunc(c.expires);
    return row;
  }), null, 2);
}

export function toExtension(cookies) {
  return JSON.stringify(cookies.map((c) => {
    const row = {
      domain: c.domain,
      name: c.name,
      value: c.value,
      path: c.path,
      secure: c.secure,
      httpOnly: c.httpOnly,
      hostOnly: !c.domain.startsWith('.'),
      sameSite: SS_OUT[c.sameSite] || 'unspecified',
      session: isSession(c),
      storeId: '0',
    };
    if (!isSession(c)) row.expirationDate = c.expires;
    return row;
  }), null, 2);
}

export function toSetCookie(cookies) {
  return cookies.map((c) => {
    const parts = [c.name + '=' + c.value, 'Domain=' + c.domain, 'Path=' + c.path];
    if (!isSession(c)) parts.push('Expires=' + new Date(Math.trunc(c.expires) * 1000).toUTCString());
    if (c.secure) parts.push('Secure');
    if (c.httpOnly) parts.push('HttpOnly');
    parts.push('SameSite=' + c.sameSite);
    return 'Set-Cookie: ' + parts.join('; ');
  }).join('\n');
}

export function toCookieHeader(cookies) {
  return 'Cookie: ' + cookies.map((c) => c.name + '=' + c.value).join('; ');
}

export function toHar(cookies) {
  return JSON.stringify(cookies.map((c) => {
    const row = {
      name: c.name,
      value: c.value,
      path: c.path,
      domain: c.domain,
      httpOnly: c.httpOnly,
      secure: c.secure,
    };
    if (!isSession(c)) {
      row.expires = new Date(Math.trunc(c.expires) * 1000).toISOString().replace(/\.\d{3}Z$/, '.000Z');
    }
    return row;
  }), null, 2);
}

export function toGoLogin(cookies) {
  return JSON.stringify(cookies.map((c) => {
    const host = c.domain.startsWith('.') ? c.domain.slice(1) : c.domain;
    const scheme = c.secure ? 'https' : 'http';
    const row = {
      url: scheme + '://' + host + c.path,
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
      session: isSession(c),
      hostOnly: !c.domain.startsWith('.'),
      secure: c.secure,
      httpOnly: c.httpOnly,
      sameSite: SS_OUT[c.sameSite] || 'unspecified',
    };
    if (!isSession(c)) row.expirationDate = c.expires;
    return row;
  }), null, 2);
}

export function toAdsPower(cookies) {
  return JSON.stringify(cookies.map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    httpOnly: c.httpOnly,
    secure: c.secure,
    session: isSession(c),
    expires: isSession(c) ? 0 : Math.trunc(c.expires),
    sameSite: SS_OUT[c.sameSite] || 'unspecified',
  })), null, 2);
}

export function write(target, cookies) {
  switch (target) {
    case 'netscape': return toNetscape(cookies);
    case 'puppeteer': return toPuppeteer(cookies);
    case 'selenium': return toSelenium(cookies);
    case 'extension': return toExtension(cookies);
    case 'set-cookie': return toSetCookie(cookies);
    case 'cookie-header': return toCookieHeader(cookies);
    case 'har': return toHar(cookies);
    case 'gologin': return toGoLogin(cookies);
    case 'adspower': return toAdsPower(cookies);
    default: return toPlaywright(cookies);
  }
}

export function remainingLabel(cookie, nowMs) {
  if (isSession(cookie)) return 'session';
  const left = Math.trunc(cookie.expires) - Math.trunc(nowMs / 1000);
  if (left <= 0) return 'expired';
  return Math.floor(left / 86400) + 'd';
}

function downloadBlob(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function createCookieConverter() {
  return {
    raw: '',
    target: 'playwright',
    tooLarge: false,
    copied: false,
    copyTimer: null,

    get detected() {
      this.tooLarge = false;
      if (!this.raw) return { format: '', cookies: [], lossy: false };
      if (new Blob([this.raw]).size > MAX_BYTES) {
        this.tooLarge = true;
        return { format: '', cookies: [], lossy: false };
      }
      return detect(this.raw);
    },

    get cookies() {
      return this.detected.cookies || [];
    },

    get inspector() {
      const now = Date.now();
      return this.cookies.map((c) => ({
        name: c.name,
        domain: c.domain,
        expires: remainingLabel(c, now),
        session: isSession(c),
        httpOnly: c.httpOnly,
        secure: c.secure,
        sameSite: c.sameSite,
        critical: /^(sessionid|ds_user_id|csrftoken)$/i.test(c.name),
      }));
    },

    get output() {
      if (!this.cookies.length) return '';
      return write(this.target, this.cookies);
    },

    get lossyTarget() {
      return this.target === 'cookie-header';
    },

    copyOutput() {
      if (!this.output) return;
      if (!(navigator.clipboard && window.isSecureContext)) return;
      navigator.clipboard.writeText(this.output).then((function ok() {
        this.copied = true;
        if (this.copyTimer) clearTimeout(this.copyTimer);
        this.copyTimer = setTimeout((function clearCopied() {
          this.copied = false;
        }).bind(this), 1800);
      }).bind(this)).catch(() => {});
    },

    downloadOutput() {
      if (!this.output) return;
      const ext = this.target === 'netscape' || this.target === 'set-cookie' || this.target === 'cookie-header' ? 'txt' : 'json';
      downloadBlob(this.output, 'accstall-cookies.' + ext, 'text/plain;charset=utf-8');
    },
  };
}
