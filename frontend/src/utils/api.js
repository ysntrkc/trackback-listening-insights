export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';

const CACHE_EXPIRATION = 5 * 60 * 1000; // 5 minutes

export const clearCache = (onlyExpired = false) => {
  try {
    const now = Date.now();
    Object.keys(sessionStorage).forEach(key => {
      if (key.startsWith('spotify-api:')) {
        const item = JSON.parse(sessionStorage.getItem(key));
        if (!onlyExpired || now - item.timestamp > CACHE_EXPIRATION) {
          sessionStorage.removeItem(key);
        }
      }
    });
  } catch (error) {
    // Silent cleanup failure
  }
};

const getFromSessionStorage = (key) => {
  try {
    clearCache(true);
    const item = sessionStorage.getItem(key);
    return item ? JSON.parse(item) : null;
  } catch (error) {
    return null;
  }
};

const saveToSessionStorage = (key, data) => {
  try {
    sessionStorage.setItem(key, JSON.stringify({
      data,
      timestamp: Date.now()
    }));
  } catch (error) {
    // Ignore storage errors
  }
};

// Pages that work without a Spotify login: file mode and the legal pages
export const isPublicPath = (path) => path.startsWith('/file') || ['/privacy', '/terms'].includes(path);

const handleResponse = async (response) => {
  // An expired, invalid or missing token (e.g. logout in another tab) cannot recover:
  // drop it and go back to login. No loop: without a token the login page sends no requests.
  // A public page stays put: reloading /file would lose the file the user is looking at.
  if (response.status === 401) {
    localStorage.removeItem('auth_token');
    clearCache();
    if (!isPublicPath(window.location.pathname)) window.location.assign('/');
  }
  const data = await response.json().catch(() => ({}));
  if (response.ok && data.status === 'success') {
    return data;
  }
  // status lets a page tell a missing permission (403) from other failures
  throw Object.assign(new Error(data.message || 'Something went wrong'), { status: response.status });
};

// One renewal at a time: the three lists load together and would each get a 401
let renewing = null;
// Bumped by logout: work that started before it must not restore the session or cache
let generation = 0;

// Swaps the httpOnly refresh cookie for a new session token: 'ok', 'expired' or 'error'
const renewSession = () => {
  const started = generation;
  renewing ??= fetch(`${BACKEND_URL}/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (response) => {
      if (response.status === 401 || started !== generation) return 'expired';
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.data?.token) return 'error';
      localStorage.setItem('auth_token', body.data.token);
      return 'ok';
    })
    .catch(() => 'error')
    .finally(() => { renewing = null; });
  return renewing;
};

const getAuthHeaders = () => {
  const token = localStorage.getItem('auth_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const withQuery = (endpoint, params) => {
  const queryString = new URLSearchParams(params).toString();
  return queryString ? `${endpoint}?${queryString}` : endpoint;
};

// Sends a request; after a 401 it renews the session once and sends it again
const sendRenewing = async (url, init = {}) => {
  const send = () => fetch(`${BACKEND_URL}${url}`, { ...init, headers: getAuthHeaders() });
  const response = await send();
  if (response.status !== 401) return response;
  const renewal = await renewSession();
  if (renewal === 'ok') return send();
  // Spotify or our server is down: keep the login, let the user retry
  if (renewal === 'error') throw new Error('Could not renew your session. Try again in a minute.');
  return response;
};

export const api = {
  // live: skip the 5-minute cache, for data that changes while the page is open
  get: async (endpoint, params = {}, { live = false } = {}) => {
    const url = withQuery(endpoint, params);
    const cacheKey = `spotify-api:${url}`;

    const cachedData = !live && getFromSessionStorage(cacheKey);
    if (cachedData) {
      return cachedData.data;
    }

    const started = generation;
    const data = await handleResponse(await sendRenewing(url));
    if (!live && started === generation) saveToSessionStorage(cacheKey, data);
    return data;
  },

  // A change on Spotify's side: never cached. Our backend answers 401 before it calls
  // Spotify, so sending again after a renewal cannot do the change twice.
  post: async (endpoint, params = {}) => handleResponse(await sendRenewing(withQuery(endpoint, params), { method: 'POST' })),

  // Deletes the refresh cookie; the caller clears the rest of the session.
  // A renewal still running could set the cookie again, so /logout waits for it.
  logout: async () => {
    generation += 1;
    await renewing;
    await fetch(`${BACKEND_URL}/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
  },
};
