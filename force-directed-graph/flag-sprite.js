// Flag sprite sheet (flags.png), rendered from the flag-icons SVG set
// (https://github.com/lipis/flag-icons, MIT License, (c) Panayiotis Lipiridis).
// Each flag is a 48 x 36 cell, ordered by ISO code, 14 cells per row.
const FLAG_SPRITE = {
  url: 'flags.png',
  cellWidth: 48,
  cellHeight: 36,
  columns: 14,
  width: 672,
  height: 432,
  codes: [
    'ad', 'ae', 'af', 'ag', 'al', 'am', 'ao', 'ar', 'at', 'au', 'az', 'ba',
    'bd', 'be', 'bf', 'bg', 'bh', 'bi', 'bj', 'bn', 'bo', 'br', 'bt', 'bw',
    'by', 'bz', 'ca', 'cd', 'cf', 'cg', 'ch', 'ci', 'cl', 'cm', 'cn', 'co',
    'cr', 'cy', 'cz', 'de', 'dj', 'dk', 'do', 'dz', 'ec', 'ee', 'eg', 'er',
    'es', 'et', 'fi', 'fr', 'ga', 'gb', 'gd', 'ge', 'gh', 'gm', 'gn', 'gq',
    'gr', 'gt', 'gw', 'gy', 'hn', 'hr', 'ht', 'hu', 'id', 'ie', 'il', 'in',
    'iq', 'ir', 'it', 'jo', 'jp', 'ke', 'kg', 'kh', 'kn', 'kp', 'kr', 'kw',
    'kz', 'la', 'lb', 'lc', 'li', 'lk', 'lr', 'ls', 'lt', 'lu', 'lv', 'ly',
    'ma', 'mc', 'md', 'me', 'mk', 'ml', 'mm', 'mn', 'mr', 'mw', 'mx', 'my',
    'mz', 'na', 'ne', 'ng', 'ni', 'nl', 'no', 'np', 'om', 'pa', 'pe', 'pg',
    'ph', 'pk', 'pl', 'pt', 'py', 'qa', 'ro', 'ru', 'rw', 'sa', 'sb', 'sd',
    'se', 'sg', 'si', 'sk', 'sl', 'sm', 'sn', 'so', 'sr', 'sv', 'sy', 'sz',
    'td', 'tg', 'th', 'tj', 'tl', 'tm', 'tn', 'tr', 'tt', 'tw', 'tz', 'ua',
    'ug', 'us', 'uy', 'uz', 'vc', 've', 'vn', 'xk', 'ye', 'za', 'zm', 'zw',
  ],
};
