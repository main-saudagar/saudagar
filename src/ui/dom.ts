export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export function el(html: string): HTMLElement {
  const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement;
}
const svg = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icon = {
  sound: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  mute: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5"/>'),
  help: svg('<path d="M8.5 8.8a3.6 3.6 0 1 1 5.4 3.200c-1.3.8-1.900 1.5-1.900 3M12 18.8v.1"/>'),
  home: svg('<path d="m4 11.5 8-7 8 7M6.5 10v9.5h11V10M10.5 19.5V14h3v5.5"/>'),
  wide: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>'),
  near: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M10.5 8v5M8 10.5h5"/>'),
  globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.500 12h17M12 3.500c3 2.600 3 14.400 0 17M12 3.500c-3 2.600-3 14.400 0 17"/>'),
  tv: svg('<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 20.5h8"/>'),
  phone: svg('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  tablet: svg('<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M11 18h2"/>'),
  prev: svg('<path d="m14.5 5-7 7 7 7"/>'),
  next: svg('<path d="m9.5 5 7 7-7 7"/>'),
  close: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  person: svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-4.5 4-6 7.5-6s6.7 1.5 7.5 6"/>'),
  robot: svg('<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13v1.5M15 13v1.5"/>'),
  crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 7 4.5 4L12 4l4.5 7L21 7l-2 12H5z" fill="#ffd24a" stroke="#12243a" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffc93a" stroke="#12243a" stroke-width="2"/><circle cx="12" cy="12" r="6" fill="none" stroke="#b8730c" stroke-width="2"/></svg>',
  house: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 12 9-8 9 8v8H3z" fill="#4fd07a" stroke="#12243a" stroke-width="2" stroke-linejoin="round"/></svg>',
  hotel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V7l8-4 8 4v14z" fill="#ff6a5a" stroke="#12243a" stroke-width="2" stroke-linejoin="round"/><path d="M9 10v2m6-2v2M9 15v2m6-2v2" stroke="#fff" stroke-width="2"/></svg>',
  bag: svg('<path d="M5 8h14l1 12H4zM9 8a3 3 0 0 1 6 0"/>'),
  dice: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 8.500v.01M15.500 8.500v.01M12 12v.01M8.500 15.500v.01M15.500 15.500v.01" stroke-width="3"/>'),
  build: svg('<path d="m3.500 11.500 8.500-7.500 8.500 7.500M6 10v10h12V10M12 11.500v5.500M9.200 14.200h5.600"/>'),
  swap: svg('<path d="M4 8.5h14l-3.5-3.5M20 15.5H6l3.5 3.5"/>'),
};
