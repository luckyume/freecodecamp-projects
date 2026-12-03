// Talks to freeCodeCamp's forum proxy and turns the raw Discourse
// `/latest.json` payload into the small shape the UI needs.

export const PROXY_URL = 'https://forum-proxy.freecodecamp.rocks/latest';
export const FORUM_URL = 'https://forum.freecodecamp.org';

const REQUEST_TIMEOUT_MS = 15000;

/**
 * Fetches the most recently active forum topics.
 * Rejects with a readable message on network errors, timeouts or bad data.
 * Pass an AbortSignal to cancel the request (e.g. when a newer one starts).
 */
export async function fetchLatestTopics(signal) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);

  try {
    const response = await fetch(PROXY_URL, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`The forum proxy answered with HTTP ${response.status}.`);
    }
    return normalizeLatest(await response.json());
  } catch (error) {
    if (timedOut) throw new Error('The forum took too long to answer.');
    if (error.name === 'AbortError') throw error;
    if (error instanceof SyntaxError) throw new Error('The forum proxy sent data that is not valid JSON.');
    if (error instanceof TypeError) throw new Error('Could not reach the forum. Check your connection and try again.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

/** Maps the Discourse payload (`users` + `topic_list.topics`) to UI topics. */
export function normalizeLatest(data) {
  const topics = data?.topic_list?.topics;
  if (!Array.isArray(topics)) {
    throw new Error('The forum proxy sent an unexpected response.');
  }

  const usersById = new Map((data.users ?? []).map((user) => [user.id, user]));

  return topics.map((topic) => {
    const topicUrl = `${FORUM_URL}/t/${topic.slug || 'topic'}/${topic.id}`;
    const postsCount = Number(topic.posts_count) || 1;

    return {
      id: topic.id,
      title: topic.title || topic.fancy_title || 'Untitled topic',
      url: topicUrl,
      lastPostUrl: `${topicUrl}/${topic.highest_post_number || postsCount}`,
      // Discourse counts the opening post too, the forum UI shows posts - 1.
      replies: Math.max(0, postsCount - 1),
      views: Number(topic.views) || 0,
      createdAt: topic.created_at,
      activityAt: topic.bumped_at || topic.last_posted_at || topic.created_at,
      pinned: Boolean(topic.pinned),
      closed: Boolean(topic.closed),
      solved: Boolean(topic.has_accepted_answer),
      tags: (topic.tags ?? [])
        .map((tag) => (typeof tag === 'string' ? tag : tag?.name))
        .filter(Boolean),
      posters: (topic.posters ?? [])
        .map((poster) => toPoster(poster, usersById.get(poster.user_id)))
        .filter(Boolean),
    };
  });
}

function toPoster(poster, user) {
  if (!user?.username) return null;
  return {
    id: user.id,
    username: user.username,
    avatar: avatarUrl(user.avatar_template, 64),
    profileUrl: `${FORUM_URL}/u/${encodeURIComponent(user.username)}`,
    role: poster.description || 'Poster',
    isLatest: String(poster.extras ?? '').includes('latest'),
  };
}

/** Discourse avatar templates look like `/user_avatar/.../{size}/123_2.png`. */
export function avatarUrl(template, size) {
  if (!template) return null;
  const path = template.replace('{size}', String(size));
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith('//')) return `https:${path}`;
  return `${FORUM_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}
