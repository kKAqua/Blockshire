const paths = {
  home: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M8 5l9 5',
  sprout: 'M12 22V11C5 11 3 7 3 3c5 0 9 2 9 8m0 4c0-5 4-8 10-8 0 5-3 8-10 8M7 22h10',
  star: 'M9 3Q8 12 1 12q7 1 8 10 1-9 9-10-8 0-9-9M19 1v6m-3-3h6m-2 13v5m-2.5-2.5h5',
  shop: 'M4 11v10h16V11M2 9l2-6h16l2 6a3 3 0 01-5 2 3 3 0 01-5 0 3 3 0 01-5 0 3 3 0 01-5-2ZM9 21v-6h6v6',
  bank: 'M2 9h20L12 3 2 9Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
  layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  photo: 'M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2M3 18l6-6 4 4 3-3 5 5M17 8a2 2 0 11-4 0 2 2 0 014 0',
  time: 'M3 11a9 9 0 119 10q-6 0-8-5M3 4v7h6M12 7v6l4 2',
  book: 'M12 6Q8 2 2 4v15q6-2 10 2 4-4 10-2V4q-6-2-10 2v15',
  wallet: 'M20 8H5a2 2 0 010-4h13v4M3 6v12q0 2 2 2h15V8M21 12h-5a2 2 0 000 4h5z',
  user: 'M14 7a4 4 0 11-8 0 4 4 0 018 0M2 21v-2a6 6 0 016-6h4a6 6 0 016 6v2M17 4q6 3 0 7M19 14q4 2 3 7',
  coins: 'M16 9A7 7 0 112 9a7 7 0 1114 0M9 6v6m-2-3h4m7 0a7 7 0 11-9 9',
  refresh: 'M20 10a8 8 0 00-14-4L3 9m0-6v6h6M4 14a8 8 0 0014 4l3-3m0 6v-6h-6',
  settings: 'M3 7h3m4 0h11M3 17h11m4 0h3M6 5h4v4H6zM14 15h4v4h-4z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M5 19 19 5',
  plus: 'M12 4v16M4 12h16',
  check: 'M4 11l5 6L20 6',
  search: 'M18 10a8 8 0 11-16 0 8 8 0 0116 0M16 16l6 6',
  file: 'M5 2h9l5 5v15H5zM14 2v5h5M8 12h8m-8 4h6',
  shield: 'M12 2l9 4v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6',
  code: 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  eye: 'M1 12Q12-4 23 12 12 28 1 12M15 12a3 3 0 11-6 0 3 3 0 016 0',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3m-4 4v3',
  box: 'M3 5h18v4H3zM5 9v12h14V9m-10 4h6',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
}
export const icon = (name, n = 19) =>
  '<svg width="' +
  n +
  '" height="' +
  n +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[name] +
  '"/></svg>'
