import { createCookieConverter } from './cookies.js';

document.addEventListener('alpine:init', () => {
  Alpine.data('accstallCookieConverter', createCookieConverter);
});
