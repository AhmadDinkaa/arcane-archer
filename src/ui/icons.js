const icon = path => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
export const icons = {
  sound: icon('<path d="M4 12h5l8-7v22l-8-7H4Z" fill="currentColor"/><path d="M21 11q4 5 0 10M24 7q8 9 0 18"/>'),
  muted: icon('<path d="M4 12h5l8-7v22l-8-7H4Z" fill="currentColor"/><path d="m22 13 6 6m0-6-6 6"/>'),
  restart: icon('<path stroke-width="2.5" d="M6 13a10.5 10.5 0 1 1 1 10M5.5 5.5V14h8"/>'),
  arrow: icon('<g transform="rotate(38 16 16)"><path d="M16 1 10 12 16 9 22 12Z" fill="currentColor" stroke-width="1.1"/><path d="M16 8v22M12 22v5l4 3 4-3v-5l-4 3z"/></g>'),
  hand: icon('<path d="M14 29 5 18a2.4 2.4 0 0 1 3.6-3.2l3.1 3.1V5.7a2.3 2.3 0 0 1 4.6 0v8.4-3.3c0-3 4.3-2.8 4.3.2v3.4-1.8c0-2.8 4.1-2.6 4.1.4v2.2c0-2.8 4.2-2.1 4.2.6V21c0 5-2 6-3 8Z" fill="#fff6da" stroke="#1d223b" stroke-width="1.4"/>'),
  gem: icon('<path d="M16 1 27 16 16 31 5 16Z" fill="#182246"/><path stroke="none" d="M16 6 22 16 16 26 10 16Z" fill="currentColor"/>'),
  separator: '<svg viewBox="0 0 116 20" fill="currentColor"><path d="m0 10 37-1 10-4-5 6zM116 10 79 9 69 5l5 6Z"/><path d="m47 10 6-2 5-7 5 7 6 2-6 2-5 7-5-7Z"/></svg>',
};
