import { Component, input } from '@angular/core';
const paths: Record<string, string> = {
  cap: 'm2 9 10-5 10 5-10 5L2 9Zm4 3v5c4 3 8 3 12 0v-5M22 9v7',
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  exams: 'M6 3h9l4 4v14H6V3Zm9 0v5h4M9 12h7M9 16h5',
  attempts: 'M9 4H5v17h14V4h-4M9 2h6v5H9zM8 12l2 2 5-5M8 18h7',
  students:
    'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3M16 3a4 4 0 0 1 0 8M22 21v-3a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  profile: 'M20 21v-2a7 7 0 0 0-14 0v2M17 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  listening: 'M3 14v-3a9 9 0 0 1 18 0v3M3 12h3v8H3zM18 12h3v8h-3z',
  reading: 'M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-2-1-6-2-10 1Zm0 0v15',
  writing: 'm15 3 6 6M4 20l4-1L21 6l-5-5L3 14l-1 7 2-1ZM12 21h10',
  speaking: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0V5Zm-3 5v2a6 6 0 0 0 12 0v-2M12 18v4M8 22h8',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  chevron: 'm9 5 7 7-7 7',
  down: 'm6 9 6 6 6-6',
  check: 'm5 12 4 4L19 6',
  close: 'm6 6 12 12M6 18 18 6',
  plus: 'M12 5v14M5 12h14',
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  clock: 'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  logout: 'M9 3H3v18h6M8 12h14m-5-5 5 5-5 5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20V7',
  star: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  mail: 'M3 5h18v14H3V5Zm0 1 9 7 9-7',
  lock: 'M5 10h14v11H5V10Zm3 0V6a4 4 0 0 1 8 0v4M12 14v3',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  save: 'M3 3h15l3 3v15H3V3Zm4 0v6h10V3M7 21v-8h10v8',
  help: 'M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  calendar: 'M3 5h18v16H3V5Zm0 5h18M7 2v6M17 2v6M7 14h2M13 14h2',
  target:
    'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-4 0a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-4 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  sparkles: 'm12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z',
  play: 'm8 4 12 8-12 8V4Z',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
};
@Component({
  selector: 'app-icon',
  template:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="path" /></svg>',
  styles:
    ':host{display:inline-flex;width:20px;height:20px;flex-shrink:0;align-items:center;justify-content:center}svg{width:100%;height:100%}',
})
export class Icon {
  name = input('sparkles');
  get path() {
    return paths[this.name()] ?? paths['sparkles'];
  }
}
