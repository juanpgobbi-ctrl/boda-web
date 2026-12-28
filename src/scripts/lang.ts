// Remembers the language a guest picks, so "/" opens it next time (their link sets our first choice).
for (const a of document.querySelectorAll<HTMLAnchorElement>('.langs a[hreflang]')) {
  a.addEventListener('click', () => {
    if (location.hash && document.getElementById(location.hash.slice(1))) a.hash = location.hash;
    document.cookie = `lang=${a.hreflang}; Path=/; Max-Age=${365 * 86400}; SameSite=Lax; Secure`;
  });
}

const panels = document.querySelectorAll<HTMLDetailsElement>('.site-head details');
for (const panel of panels) {
  panel.addEventListener('toggle', () => {
    if (panel.open) for (const other of panels) if (other !== panel) other.open = false;
  });
  const closeOutside = (event: Event) => {
    if (panel.open && !panel.contains(event.target as Node)) panel.open = false;
  };
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel.open) {
      panel.open = false;
      panel.querySelector('summary')?.focus();
    }
  });
}
