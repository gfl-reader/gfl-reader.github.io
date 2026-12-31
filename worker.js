// Cloudflare Worker backing the Tololo titlebar like counter.
//
// The D1 table `target_likes (target TEXT, voter TEXT, PRIMARY KEY (target, voter))`
// enforces one like per visitor per target. Turnstile proves the visitor is human;
// `voter` is a server-side salted hash of the connecting IP, so a client cannot
// mint extra votes by changing a local identifier.

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const LIKE_ACTION = 'tololo-like';
const ALLOWED_TARGETS = new Set(['tololo']);
const ALLOWED_SITE_HOSTS = new Set([
  'gfl-reader.github.io',
  'gfstory.pages.dev',
  'gfstory-en.pages.dev',
  'gfstory-o3o.pages.dev',
]);

function corsHeaders(request) {
  const origin = request.headers.get('origin');
  const selfUrl = new URL(request.url);
  let trusted = false;
  if (origin && /^https?:\/\//i.test(origin)) {
    try {
      const { hostname } = new URL(origin);
      trusted = origin === selfUrl.origin
        || ALLOWED_SITE_HOSTS.has(hostname)
        || /^[a-z0-9-]+\.pages\.dev$/i.test(hostname)
        || hostname === 'localhost';
    } catch {
      trusted = false;
    }
  }
  const headers = {
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (trusted) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
  }
  return headers;
}

function jsonResponse(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request),
    },
  });
}

function clientIp(request) {
  const direct = request.headers.get('cf-connecting-ip');
  if (direct) {
    return direct.trim();
  }
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded ? forwarded.split(',')[0].trim() : '';
}

async function voterFor(request, env) {
  const ip = clientIp(request);
  if (!ip) {
    return null;
  }
  const salt = env.VOTER_SALT || env.TURNSTILE_SECRET || 'gfstory-likes';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function verifyTurnstile(token, request, env) {
  if (typeof token !== 'string' || !token) {
    return { ok: false, error: 'Missing Turnstile token.' };
  }
  if (!env.TURNSTILE_SECRET) {
    return { ok: false, error: 'Turnstile secret is not configured.' };
  }
  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET,
    response: token,
  });
  const ip = clientIp(request);
  if (ip) {
    body.set('remoteip', ip);
  }
  let response;
  try {
    response = await fetch(VERIFY_URL, { method: 'POST', body });
  } catch {
    return { ok: false, error: 'Could not reach Turnstile.' };
  }
  if (!response.ok) {
    return { ok: false, error: 'Turnstile verification failed.' };
  }
  const result = await response.json();
  if (!result.success) {
    return { ok: false, error: 'Turnstile challenge was not accepted.' };
  }
  if (result.action && result.action !== LIKE_ACTION) {
    return { ok: false, error: 'Unexpected Turnstile action.' };
  }
  return { ok: true };
}

async function likeCount(db, target) {
  const row = await db.prepare('SELECT COUNT(*) AS count FROM target_likes WHERE target = ?')
    .bind(target).first();
  return Number(row?.count ?? 0);
}

async function handleGet(request, env, url) {
  const target = url.searchParams.get('target') || 'tololo';
  if (!ALLOWED_TARGETS.has(target)) {
    return jsonResponse(request, { error: 'Unknown like target.' }, 400);
  }
  const voter = await voterFor(request, env);
  const count = await likeCount(env.likes, target);
  let liked = false;
  if (voter) {
    const existing = await env.likes.prepare(
      'SELECT 1 FROM target_likes WHERE target = ? AND voter = ?',
    ).bind(target, voter).first();
    liked = Boolean(existing);
  }
  return jsonResponse(request, { target, count, liked });
}

async function handlePost(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(request, { error: 'Invalid JSON body.' }, 400);
  }
  const target = payload?.target || 'tololo';
  if (!ALLOWED_TARGETS.has(target)) {
    return jsonResponse(request, { error: 'Unknown like target.' }, 400);
  }
  const voter = await voterFor(request, env);
  if (!voter) {
    return jsonResponse(request, { error: 'Unable to identify visitor.' }, 400);
  }
  const verification = await verifyTurnstile(
    payload?.token ?? payload?.['cf-turnstile-response'], request, env,
  );
  if (!verification.ok) {
    return jsonResponse(request, { error: verification.error }, 400);
  }
  const inserted = await env.likes.prepare(
    'INSERT OR IGNORE INTO target_likes (target, voter) VALUES (?, ?)',
  ).bind(target, voter).run();
  const count = await likeCount(env.likes, target);
  return jsonResponse(request, {
    target,
    count,
    liked: true,
    added: Number(inserted.meta?.changes ?? 0) > 0,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname !== '/api/likes' && pathname !== '/api/like') {
      return new Response('Not found', { status: 404 });
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (pathname === '/api/likes' && request.method === 'GET') {
      return handleGet(request, env, url);
    }
    if (pathname === '/api/like' && request.method === 'POST') {
      return handlePost(request, env);
    }
    return jsonResponse(request, { error: 'Method not allowed.' }, 405);
  },
};
