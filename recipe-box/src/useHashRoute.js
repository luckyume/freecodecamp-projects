import { useEffect, useState } from 'react';

// Hash-based routes keep deep links and the back button working on a
// static host such as GitHub Pages:
//   #/                   -> index
//   #/new                -> new recipe form
//   #/recipes/:id        -> recipe view
//   #/recipes/:id/edit   -> edit form

function safeDecode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function parseHash(hash) {
  const path = safeDecode(hash.replace(/^#/, '')) || '/';
  let match;
  if (path === '/new') return { name: 'new' };
  if ((match = path.match(/^\/recipes\/([\w-]+)\/edit\/?$/))) return { name: 'edit', id: match[1] };
  if ((match = path.match(/^\/recipes\/([\w-]+)\/?$/))) return { name: 'view', id: match[1] };
  return { name: 'index' };
}

export function navigate(path) {
  window.location.hash = path;
}

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}
