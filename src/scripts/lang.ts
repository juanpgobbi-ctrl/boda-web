// Remembers the language a guest picks, so "/" opens it next time (their link sets our first choice).
for (const a of document.querySelectorAll<HTMLAnchorElement>('.langs a[hreflang]')) {
  a.addEventListener('click', () => {
    document.cookie = `lang=${a.hreflang}; Path=/; Max-Age=${365 * 86400}; SameSite=Lax; Secure`;
  });
}
