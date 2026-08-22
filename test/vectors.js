import assert from 'node:assert/strict';
import {
  detect,
  write,
  toAdsPower,
  toGoLogin,
  toPlaywright,
  toNetscape,
} from '../src/cookies.js';

const playwright = JSON.stringify([{
  name: 'sessionid',
  value: 'abc',
  domain: '.example.com',
  path: '/',
  expires: 2000000000,
  httpOnly: true,
  secure: true,
  sameSite: 'Lax',
}]);

const pw = detect(playwright);
assert.equal(pw.format, 'playwright');
assert.equal(pw.cookies.length, 1);
assert.equal(pw.cookies[0].name, 'sessionid');
assert.equal(pw.cookies[0].expires, 2000000000);

const netscape = toNetscape(pw.cookies);
assert.ok(netscape.startsWith('# Netscape HTTP Cookie File'));
assert.ok(netscape.includes('#HttpOnly_.example.com'));
const back = detect(netscape);
assert.equal(back.format, 'netscape');
assert.equal(back.cookies[0].name, 'sessionid');
assert.equal(back.cookies[0].httpOnly, true);
assert.equal(back.cookies[0].domain, '.example.com');

const pwAgain = JSON.parse(toPlaywright(back.cookies));
assert.equal(pwAgain[0].name, 'sessionid');
assert.equal(pwAgain[0].expires, 2000000000);
assert.equal(pwAgain[0].session, undefined);

const ads = JSON.parse(toAdsPower(pw.cookies));
assert.equal(ads[0].expires, 2000000000);
assert.equal(ads[0].url, undefined);
assert.equal(ads[0].expirationDate, undefined);
assert.equal(ads[0].session, false);

const go = JSON.parse(toGoLogin(pw.cookies));
assert.equal(go[0].url, 'https://example.com/');
assert.equal(go[0].expirationDate, 2000000000);
assert.equal(go[0].expires, undefined);

const sessionPw = detect(JSON.stringify([{
  name: 'tmp',
  value: '1',
  domain: 'example.com',
  path: '/',
  expires: -1,
  httpOnly: false,
  secure: false,
  sameSite: 'Lax',
}]));
const adsSession = JSON.parse(toAdsPower(sessionPw.cookies));
assert.equal(adsSession[0].expires, 0);
assert.equal(adsSession[0].session, true);

const adsIn = detect(JSON.stringify([{
  name: 'tmp',
  value: '1',
  domain: 'example.com',
  path: '/',
  session: true,
  expires: 0,
  httpOnly: false,
  secure: false,
  sameSite: 'lax',
}]));
assert.equal(adsIn.format, 'adspower');
assert.equal(adsIn.cookies[0].expires, -1);

const header = detect('Cookie: a=1; b=2');
assert.equal(header.format, 'cookie-header');
assert.equal(header.lossy, true);
assert.equal(write('cookie-header', header.cookies), 'Cookie: a=1; b=2');

const setCookie = detect('Set-Cookie: sid=xyz; Domain=.example.com; Path=/; Secure; HttpOnly; SameSite=Lax');
assert.equal(setCookie.format, 'set-cookie');
assert.equal(setCookie.cookies[0].name, 'sid');
assert.equal(setCookie.cookies[0].secure, true);
assert.equal(setCookie.cookies[0].httpOnly, true);

console.log('accstall-cookie-converter: all vectors passed');
