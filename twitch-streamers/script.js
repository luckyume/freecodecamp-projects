'use strict';

/*
 * Twitch Streamers
 *
 * Live data comes from Twitch's Helix API through freeCodeCamp's proxy, which
 * needs no API key. If that fails (for example while the proxy's own Twitch
 * token is being renewed), the app falls back to the proxy's archived snapshot
 * of the old Twitch API and says so on the page.
 */

const PROXY = 'https://twitch-proxy.freecodecamp.rocks';
const STREAMERS = ['ESL_SC2', 'OgamingSC2', 'cretetion', 'freecodecamp', 'storbeck', 'habathcx', 'RobotCaleb', 'noobs2ninjas'];
const FEATURED = 'freecodecamp';

const ui = {
  notice: document.getElementById('notice'),
  spotlight: document.getElementById('spotlight'),
  spotlightAvatar: document.getElementById('spotlight-avatar'),
  spotlightStatus: document.getElementById('spotlight-status'),
  spotlightDetail: document.getElementById('spotlight-detail'),
  filters: [...document.querySelectorAll('.filter')],
  counts: [...document.querySelectorAll('[data-count]')],
  updated: document.getElementById('updated'),
  refresh: document.getElementById('refresh'),
  channels: document.getElementById('channels'),
  empty: document.getElementById('empty')
};

const state = {
  channels: [],   // normalised channel objects, see loadLive()
  filter: 'all',  // 'all' | 'online' | 'offline'
  source: null,   // 'live' | 'snapshot'
  loading: false,
  updatedAt: null
};

const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

/* ---------- Helpers ---------- */

async function getJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
  return response.json();
}

function repeatParam(name, values) {
  return values.map((value) => `${name}=${encodeURIComponent(value)}`).join('&');
}

function channelUrl(login) {
  return `https://www.twitch.tv/${encodeURIComponent(login.toLowerCase())}`;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatUptime(startedAt) {
  if (!startedAt) return '';
  const minutes = Math.floor((Date.now() - new Date(startedAt).getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return '';
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`;
}

/* ---------- Loading data ---------- */

// Helix: one request for the accounts, one for whoever is live.
async function loadLive(logins) {
  const [users, streams] = await Promise.all([
    getJSON(`${PROXY}/helix/users?${repeatParam('login', logins)}`),
    getJSON(`${PROXY}/helix/streams?${repeatParam('user_login', logins)}`)
  ]);

  // Twitch errors (such as an expired token) come through as { error, status, message }.
  if (!Array.isArray(users.data) || !Array.isArray(streams.data)) {
    throw new Error(users.message || streams.message || 'Unexpected response from the Twitch proxy');
  }
  if (users.data.length === 0) throw new Error('The Twitch proxy returned no channels');

  const gameNames = await lookUpGameNames(streams.data);
  const usersByLogin = new Map(users.data.map((user) => [user.login.toLowerCase(), user]));
  const streamsByUserId = new Map(streams.data.map((stream) => [stream.user_id, stream]));
  const streamsByLogin = new Map(
    streams.data.map((stream) => [(stream.user_login || stream.user_name || '').toLowerCase(), stream])
  );

  return logins.map((login) => {
    const key = login.toLowerCase();
    const user = usersByLogin.get(key);
    const stream = (user && streamsByUserId.get(user.id)) || streamsByLogin.get(key);
    return {
      login: key,
      name: (user && user.display_name) || (stream && stream.user_name) || login,
      url: channelUrl(key),
      exists: Boolean(user || stream),
      live: Boolean(stream),
      avatar: (user && user.profile_image_url) || '',
      banner: (user && user.offline_image_url) || '',
      about: (user && user.description) || '',
      game: stream ? stream.game_name || gameNames.get(stream.game_id) || '' : '',
      title: stream ? stream.title || '' : '',
      viewers: stream ? stream.viewer_count : null,
      startedAt: stream ? stream.started_at : null,
      preview: stream && stream.thumbnail_url
        ? stream.thumbnail_url.replace('{width}', '640').replace('{height}', '360')
        : ''
    };
  });
}

// Older Helix responses only include a game_id, so look the names up when needed.
async function lookUpGameNames(streams) {
  const names = new Map();
  const ids = [...new Set(streams.filter((s) => !s.game_name && s.game_id).map((s) => s.game_id))];
  if (ids.length === 0) return names;
  try {
    const games = await getJSON(`${PROXY}/helix/games?${repeatParam('id', ids)}`);
    (games.data || []).forEach((game) => names.set(game.id, game.name));
  } catch (error) {
    console.warn('Could not look up game names:', error);
  }
  return names;
}

// Fallback: the proxy's archived copy of the old v3 ("kraken") API.
async function loadSnapshot(logins) {
  const channels = await Promise.all(logins.map(async (login) => {
    const name = encodeURIComponent(login);
    const [channel, streamInfo] = await Promise.all([
      getJSON(`${PROXY}/twitch-api/channels/${name}`).catch(() => null),
      getJSON(`${PROXY}/twitch-api/streams/${name}`).catch(() => null)
    ]);
    const stream = streamInfo && streamInfo.stream;
    const details = (stream && stream.channel) || channel;
    const exists = Boolean(details && !details.error);

    return {
      login: login.toLowerCase(),
      name: (exists && details.display_name) || login,
      url: channelUrl(login),
      exists,
      live: Boolean(stream),
      avatar: (exists && details.logo) || '',
      banner: (exists && details.video_banner) || '',
      about: exists && !stream && details.status ? `Last stream: ${details.status}` : '',
      game: stream ? stream.game || '' : '',
      title: stream ? details.status || '' : '',
      viewers: stream ? stream.viewers : null,
      startedAt: null, // the snapshot is years old, so a running time would be misleading
      preview: stream && stream.preview ? stream.preview.large || stream.preview.medium || '' : ''
    };
  }));

  if (!channels.some((channel) => channel.exists)) throw new Error('The archived snapshot is unavailable too');
  return channels;
}

async function loadChannels() {
  if (state.loading) return;
  state.loading = true;
  ui.refresh.disabled = true;
  ui.refresh.textContent = 'Loading…';
  ui.channels.setAttribute('aria-busy', 'true');
  if (state.channels.length === 0) renderSkeletons();

  let channels = null;
  let source = null;
  try {
    channels = await loadLive(STREAMERS);
    source = 'live';
  } catch (liveError) {
    console.warn('Live Twitch data unavailable, using the archived snapshot instead:', liveError);
    try {
      channels = await loadSnapshot(STREAMERS);
      source = 'snapshot';
    } catch (snapshotError) {
      console.error('Could not load any channel data:', snapshotError);
    }
  }

  state.loading = false;
  ui.refresh.disabled = false;
  ui.refresh.textContent = 'Refresh';
  ui.channels.setAttribute('aria-busy', 'false');

  if (!channels) {
    renderFailure();
    return;
  }
  state.channels = channels;
  state.source = source;
  state.updatedAt = new Date();
  render();
}

/* ---------- Rendering ---------- */

function avatarFor(channel, target) {
  const holder = target || element('span', 'avatar');
  holder.replaceChildren(document.createTextNode(channel.name.charAt(0).toUpperCase()));
  if (channel.avatar) {
    const image = element('img');
    image.src = channel.avatar;
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove()); // the initial letter shows instead
    holder.append(image);
  }
  return holder;
}

function createCard(channel) {
  const item = element('li', `channel ${channel.live ? 'channel--live' : 'channel--offline'}`);
  const link = element('a', 'channel__link');
  link.href = channel.url;
  link.target = '_blank';
  link.rel = 'noopener';

  const media = element('div', 'channel__media');
  const picture = channel.live ? channel.preview : channel.banner;
  if (picture) {
    const image = element('img', 'channel__picture');
    image.src = picture;
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove());
    media.append(image);
  }
  const badgeText = channel.live ? 'Live' : channel.exists ? 'Offline' : 'Unavailable';
  media.append(element('span', `badge ${channel.live ? 'badge--live' : 'badge--offline'}`, badgeText));
  if (channel.live && typeof channel.viewers === 'number') {
    media.append(element('span', 'viewers', `${compactNumber.format(channel.viewers)} watching`));
  }

  const text = element('div', 'channel__text');
  text.append(element('h2', 'channel__name', channel.name));
  if (channel.live) {
    text.append(element('p', 'channel__game', channel.game || 'Streaming now'));
    if (channel.title) text.append(element('p', 'channel__title', channel.title));
    const uptime = formatUptime(channel.startedAt);
    if (uptime) text.append(element('p', 'channel__meta', `Live for ${uptime}`));
  } else if (channel.exists) {
    text.append(element('p', 'channel__game', 'Offline'));
    if (channel.about) text.append(element('p', 'channel__about', channel.about));
  } else {
    text.append(element('p', 'channel__game', 'Account not found'));
    text.append(element('p', 'channel__about', 'This channel may have been renamed or closed.'));
  }

  const body = element('div', 'channel__body');
  body.append(avatarFor(channel), text);
  link.append(media, body);
  item.append(link);
  return item;
}

function sortChannels(channels) {
  const rank = (channel) => (channel.live ? 0 : channel.exists ? 1 : 2);
  return [...channels].sort((a, b) =>
    rank(a) - rank(b) ||
    (b.viewers || 0) - (a.viewers || 0) ||
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
  );
}

function matchesFilter(channel) {
  if (state.filter === 'online') return channel.live;
  if (state.filter === 'offline') return !channel.live;
  return true;
}

function renderList() {
  const visible = sortChannels(state.channels).filter(matchesFilter);
  ui.channels.replaceChildren(...visible.map(createCard));

  const emptyMessages = {
    online: 'Nobody on this list is live right now. Check back later!',
    offline: 'Everyone on this list is live right now!',
    all: 'No channels to show.'
  };
  ui.empty.textContent = emptyMessages[state.filter];
  ui.empty.hidden = visible.length > 0;
}

function renderCounts() {
  const online = state.channels.filter((channel) => channel.live).length;
  const totals = { all: state.channels.length, online, offline: state.channels.length - online };
  ui.counts.forEach((count) => {
    count.textContent = totals[count.dataset.count];
  });
}

function renderSpotlight() {
  const channel = state.channels.find((c) => c.login === FEATURED);
  const archived = state.source === 'snapshot' ? ' (archived snapshot)' : '';
  let status;
  let detail;

  if (!channel || !channel.exists) {
    ui.spotlight.dataset.state = 'unknown';
    status = 'freeCodeCamp’s status is unavailable';
    detail = 'Open the channel on Twitch to check.';
  } else if (channel.live) {
    ui.spotlight.dataset.state = 'live';
    status = `freeCodeCamp is live now${archived}`;
    detail = [channel.game, channel.title].filter(Boolean).join(' · ') || 'Streaming now';
  } else {
    ui.spotlight.dataset.state = 'offline';
    status = `freeCodeCamp is offline${archived}`;
    detail = 'Open the channel for past broadcasts and the schedule.';
  }

  ui.spotlightStatus.textContent = status;
  ui.spotlightDetail.textContent = detail;
  ui.spotlight.setAttribute('aria-label', `${status}. ${detail} Opens freeCodeCamp’s Twitch channel.`);
  if (channel) avatarFor(channel, ui.spotlightAvatar);
}

function render() {
  renderSpotlight();
  renderCounts();
  renderList();

  ui.notice.hidden = state.source !== 'snapshot';
  ui.notice.textContent = 'Live data from Twitch isn’t available right now, so you’re seeing the ' +
    'freeCodeCamp proxy’s archived snapshot of these channels.';
  ui.updated.textContent = `Updated ${state.updatedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

function renderSkeletons() {
  const placeholders = STREAMERS.map(() => {
    const item = element('li', 'channel channel--skeleton');
    item.setAttribute('aria-hidden', 'true');
    item.innerHTML =
      '<div class="channel__link"><div class="channel__media"></div>' +
      '<div class="channel__body"><span class="avatar"></span><div class="channel__text">' +
      '<span class="skeleton-line"></span><span class="skeleton-line skeleton-line--short"></span>' +
      '</div></div></div>';
    return item;
  });
  ui.channels.replaceChildren(...placeholders);
}

function renderFailure() {
  if (state.channels.length > 0) {
    // Keep showing the last good data and explain that the refresh failed.
    ui.notice.textContent = 'Couldn’t refresh the channel list. Showing the last data that loaded.';
    ui.notice.hidden = false;
    return;
  }
  ui.spotlight.dataset.state = 'unknown';
  ui.spotlightStatus.textContent = 'Couldn’t reach Twitch';
  ui.spotlightDetail.textContent = 'Open the channel on Twitch to check whether freeCodeCamp is live.';
  ui.channels.replaceChildren();
  ui.empty.textContent = 'The channel list couldn’t be loaded. Check your connection and press Refresh.';
  ui.empty.hidden = false;
}

/* ---------- Events ---------- */

ui.filters.forEach((button) => {
  button.addEventListener('click', () => {
    state.filter = button.dataset.filter;
    ui.filters.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
    renderList();
  });
});

ui.refresh.addEventListener('click', loadChannels);

loadChannels();
