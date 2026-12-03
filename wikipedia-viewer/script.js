'use strict';

/*
 * Wikipedia Viewer
 *
 * Searches English Wikipedia with the MediaWiki Action API. One request uses
 * the search results as a "generator" and asks for a short plain-text intro,
 * a thumbnail and the URL of every page it finds. `origin=*` makes it an
 * anonymous CORS request, so no API key or proxy is needed.
 */

const API_URL = 'https://en.wikipedia.org/w/api.php';
const PAGE_SIZE = 20;

const ui = {
  form: document.getElementById('search-form'),
  input: document.getElementById('query'),
  results: document.getElementById('results'),
  summary: document.getElementById('summary'),
  retry: document.getElementById('retry'),
  list: document.getElementById('result-list'),
  more: document.getElementById('more')
};

const state = {
  query: '',
  nextOffset: null, // where the next page of results starts, if there is one
  shown: 0,
  controller: null  // aborts a request that a newer search has replaced
};

/* ---------- API ---------- */

function searchUrl(query, offset) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    origin: '*',
    generator: 'search',
    gsrsearch: query,
    gsrnamespace: '0',
    gsrlimit: String(PAGE_SIZE),
    prop: 'extracts|pageimages|info',
    exintro: '1',
    explaintext: '1',
    exsentences: '2',
    exlimit: String(PAGE_SIZE),
    piprop: 'thumbnail',
    pithumbsize: '160',
    pilimit: String(PAGE_SIZE),
    inprop: 'url'
  });
  if (offset) params.set('gsroffset', String(offset));
  return `${API_URL}?${params}`;
}

async function fetchResults(query, offset) {
  if (state.controller) state.controller.abort();
  const controller = new AbortController();
  state.controller = controller;

  const response = await fetch(searchUrl(query, offset), { signal: controller.signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (data.error) throw new Error(data.error.info || data.error.code);

  // With no matches the API leaves out "query" entirely.
  const raw = data.query && data.query.pages;
  const pages = Array.isArray(raw) ? raw.slice() : Object.values(raw || {});
  pages.sort((a, b) => (a.index || 0) - (b.index || 0)); // "index" is the search rank

  const next = data.continue && data.continue.gsroffset ? data.continue.gsroffset : null;
  return { pages, next };
}

/* ---------- Rendering ---------- */

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function articleUrl(page) {
  return page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`;
}

function readableUrl(href) {
  try {
    const url = new URL(href);
    return url.host + decodeURIComponent(url.pathname);
  } catch {
    return href;
  }
}

function createResult(page) {
  const item = element('li', 'result');
  const link = element('a', 'result__link');
  link.href = articleUrl(page);
  link.target = '_blank';
  link.rel = 'noopener';

  const text = element('div', 'result__text');
  text.append(
    element('h2', 'result__title', page.title),
    element('p', 'result__extract', page.extract || 'No summary available. Open the article to read more.'),
    element('span', 'result__url', readableUrl(link.href))
  );
  link.append(text);

  const thumbnail = page.thumbnail;
  if (thumbnail && /^https:\/\//.test(thumbnail.source)) {
    const image = element('img', 'result__thumb');
    image.src = thumbnail.source;
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove());
    link.append(image);
  }

  item.append(link);
  return item;
}

function showSkeletons() {
  const placeholders = Array.from({ length: 4 }, () => {
    const item = element('li', 'result result--skeleton');
    item.setAttribute('aria-hidden', 'true');
    item.innerHTML = '<div class="result__link"><div class="result__text">' +
      '<span class="skeleton skeleton--title"></span><span class="skeleton"></span>' +
      '<span class="skeleton skeleton--short"></span></div></div>';
    return item;
  });
  ui.list.replaceChildren(...placeholders);
}

function setSummary(message) {
  ui.summary.textContent = message;
  ui.summary.hidden = !message;
}

function describeCount() {
  const plural = state.shown === 1 ? 'article' : 'articles';
  setSummary(`Showing ${state.shown} ${plural} for “${state.query}”`);
}

function updateAddress(query) {
  const url = query ? `?q=${encodeURIComponent(query)}` : window.location.pathname;
  window.history.replaceState(null, '', url);
}

/* ---------- Searching ---------- */

async function search(query) {
  state.query = query;
  state.nextOffset = null;
  state.shown = 0;
  document.body.classList.add('has-results');
  ui.retry.hidden = true;
  ui.more.hidden = true;
  ui.results.setAttribute('aria-busy', 'true');
  setSummary(`Searching for “${query}”…`);
  showSkeletons();
  updateAddress(query);

  try {
    const { pages, next } = await fetchResults(query);
    state.nextOffset = next;
    state.shown = pages.length;
    ui.list.replaceChildren(...pages.map(createResult));
    if (pages.length === 0) {
      setSummary(`No articles match “${query}”. Check the spelling or try other words.`);
    } else {
      describeCount();
    }
    ui.more.hidden = !next;
  } catch (error) {
    if (error.name === 'AbortError') return; // replaced by a newer search
    console.error('Wikipedia search failed:', error);
    ui.list.replaceChildren();
    setSummary('Couldn’t reach Wikipedia. Check your connection and try again.');
    ui.retry.hidden = false;
  } finally {
    ui.results.setAttribute('aria-busy', 'false');
  }
}

async function loadMore() {
  if (!state.nextOffset) return;
  ui.more.disabled = true;
  ui.more.textContent = 'Loading…';

  try {
    const { pages, next } = await fetchResults(state.query, state.nextOffset);
    state.nextOffset = next;
    state.shown += pages.length;
    ui.list.append(...pages.map(createResult));
    describeCount();
  } catch (error) {
    if (error.name === 'AbortError') return;
    console.error('Loading more results failed:', error);
    setSummary('Couldn’t load more results. Please try again.');
  } finally {
    ui.more.disabled = false;
    ui.more.textContent = 'Show more results';
    ui.more.hidden = !state.nextOffset;
  }
}

/* ---------- Events ---------- */

ui.form.addEventListener('submit', (event) => {
  event.preventDefault();
  const query = ui.input.value.trim();
  if (!query) {
    ui.input.focus();
    return;
  }
  ui.input.blur(); // closes the on-screen keyboard on phones
  search(query);
});

ui.retry.addEventListener('click', () => search(state.query));
ui.more.addEventListener('click', loadMore);

// Support shareable links such as ?q=octopus
const initialQuery = (new URLSearchParams(window.location.search).get('q') || '').trim();
if (initialQuery) {
  ui.input.value = initialQuery;
  search(initialQuery);
}
