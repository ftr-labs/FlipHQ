export const PRIVACY_URL = 'https://ftr-labs.github.io/FlipHQ/privacy-policy.html';
export const SUPPORT_URL = 'https://ftr-labs.github.io/FlipHQ/support.html';

export const youtubeSearchUrl = (query) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

export const ifixitSearchUrl = (query) =>
  `https://www.ifixit.com/Search?query=${encodeURIComponent(query)}`;

export const ebaySoldUrl = (query) =>
  `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}&LH_Sold=1&LH_Complete=1`;
