import {
  KNOWN_LANDMARKS,
  KNOWN_TOWNS,
  STATE_COORDINATES,
  getCoordinatesFromPostcode,
  isReasonableCoordinates,
  type LocationCoordinates,
  type LocationSuggestion,
} from './geo-data';
import { extractEmbeddedCoordinates, normalizeCoordinates } from './location';

/**
 * Offline location engine for Malaysian places. Resolves postcodes, landmarks, towns and states
 * with zero network latency. Isomorphic: safe on both client and server.
 *
 * Matching is token based (word boundaries), so short keys such as "um" never fire inside
 * unrelated words like "Kuala Lumpur".
 */

export type MatchLevel = 'coordinates' | 'landmark' | 'town' | 'state' | 'postcode';

export interface LocalMatch extends LocationCoordinates {
  level: MatchLevel;
  /** True when the query is only a place name, with no street/unit detail left over. */
  exact: boolean;
}

export interface LocalSuggestion extends LocationSuggestion {
  /** True when the query equals or prefixes the place name (a confident autocomplete hit). */
  strong: boolean;
}

type EntryLevel = 'landmark' | 'town' | 'state';

interface Entry {
  key: string;
  name: string;
  state?: string;
  words: number;
  level: EntryLevel;
  lat: number;
  lng: number;
  label: string;
  /** Ambiguous short names (e.g. "yan") only match when they are the whole query. */
  weak: boolean;
  /** Alias spellings that should resolve but never be listed as suggestions. */
  hidden: boolean;
}

const LEVEL_RANK: Record<EntryLevel, number> = { landmark: 0, town: 1, state: 2 };
const WEAK_KEYS = new Set(['um', 'sik', 'yan']);
const ACRONYMS = new Set(['kl', 'jb', 'klcc', 'klia', 'klia2', 'utm', 'usm', 'um', 'ukm', 'upm', 'utar', 'usj', 'ss2', 'ttdi']);
const COUNTRY_KEYS = new Set(['singapore', 'brunei', 'indonesia', 'thailand']);
/** Admin words that carry no street-level detail. */
const NOISE = new Set(['malaysia', 'my', 'wp', 'w', 'p', 'wilayah', 'persekutuan', 'negeri']);
const POSTCODE_RE = /^\d{5}$/;

/** Max distance (km) a remote result may sit from a local anchor before it is considered a wrong match. */
export const ANCHOR_TOLERANCE_KM: Partial<Record<MatchLevel, number>> = {
  landmark: 40,
  town: 60,
  postcode: 100,
};

export function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}

export function distanceKm(a: LocationCoordinates, b: LocationCoordinates): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function titleCase(key: string): string {
  if (ACRONYMS.has(key)) return key.toUpperCase();
  return key
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function buildLabel(name: string, level: EntryLevel, key: string, state?: string): string {
  if (level === 'state' && COUNTRY_KEYS.has(key)) return name;
  const parts = [name];
  if (state && state.toLowerCase() !== name.toLowerCase()) parts.push(state);
  if (state !== 'Brunei') parts.push('Malaysia');
  return parts.join(', ');
}

interface Index {
  byKey: Map<string, Entry>;
  entries: Entry[];
  maxWords: number;
}

let indexCache: Index | null = null;

/** Built once, lazily. Replaces the old per-call regex compilation and sorting. */
function getIndex(): Index {
  if (indexCache) return indexCache;

  const byKey = new Map<string, Entry>();
  let maxWords = 1;

  const add = (rawKey: string, level: EntryLevel, c: LocationCoordinates, state?: string) => {
    const tokens = tokenize(rawKey);
    if (tokens.length === 0) return;
    const key = tokens.join(' ');
    const existing = byKey.get(key);
    if (existing && LEVEL_RANK[existing.level] <= LEVEL_RANK[level]) return;

    const name = titleCase(key);
    byKey.set(key, {
      key,
      name,
      state,
      words: tokens.length,
      level,
      lat: c.lat,
      lng: c.lng,
      label: buildLabel(name, level, key, state),
      weak: WEAK_KEYS.has(key),
      hidden: key.startsWith('w p ') || key.startsWith('wilayah persekutuan'),
    });
    maxWords = Math.max(maxWords, tokens.length);
  };

  for (const [k, v] of Object.entries(STATE_COORDINATES)) add(k, 'state', v);
  for (const [k, v] of Object.entries(KNOWN_TOWNS)) add(k, 'town', v, v.state);
  for (const [k, v] of Object.entries(KNOWN_LANDMARKS)) add(k, 'landmark', v, v.state);

  indexCache = { byKey, entries: [...byKey.values()], maxWords };
  return indexCache;
}

interface Hit {
  entry: Entry;
  start: number;
  len: number;
}

function readCoordinates(query: string) {
  const point = extractEmbeddedCoordinates(query);
  return point && isReasonableCoordinates(point.lat, point.lng) ? point : null;
}

/**
 * Resolve free text to a known place. Returns base (un-jittered) coordinates.
 * Precedence: embedded coordinates > landmark > town > state > postcode.
 */
export function resolveLocally(address: string): LocalMatch | null {
  if (!address || !address.trim()) return null;

  const embedded = readCoordinates(address);
  if (embedded) {
    return { ...embedded, level: 'coordinates', exact: true };
  }

  const tokens = tokenize(address);
  if (tokens.length === 0) return null;

  const { byKey, maxWords } = getIndex();

  // Left-to-right longest match over word n-grams.
  const hits: Hit[] = [];
  const uncovered: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    let matched = false;
    for (let n = Math.min(maxWords, tokens.length - i); n >= 1; n--) {
      const entry = byKey.get(tokens.slice(i, i + n).join(' '));
      if (entry) {
        hits.push({ entry, start: i, len: n });
        i += n;
        matched = true;
        break;
      }
    }
    if (!matched) {
      uncovered.push(tokens[i]);
      i++;
    }
  }

  // Weak (ambiguous) names only count when they are the entire query.
  const isEntireQuery = hits.length === 1 && uncovered.every((t) => NOISE.has(t) || POSTCODE_RE.test(t));
  const usable = hits.filter((h) => !h.entry.weak || isEntireQuery);
  const ignored = hits.filter((h) => !usable.includes(h));
  const leftover = [...uncovered, ...ignored.flatMap((h) => tokens.slice(h.start, h.start + h.len))].filter(
    (t) => !NOISE.has(t) && !POSTCODE_RE.test(t)
  );
  const exact = leftover.length === 0;

  if (usable.length > 0) {
    const best = [...usable].sort(
      (a, b) =>
        LEVEL_RANK[a.entry.level] - LEVEL_RANK[b.entry.level] || b.len - a.len || a.start - b.start
    )[0];
    return { lat: best.entry.lat, lng: best.entry.lng, level: best.entry.level, exact };
  }

  const postcode = tokens.find((t) => POSTCODE_RE.test(t));
  if (postcode) {
    const c = getCoordinatesFromPostcode(postcode);
    if (c) return { lat: c.lat, lng: c.lng, level: 'postcode', exact };
  }

  return null;
}

function hashString(str: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SPREAD: Record<MatchLevel, number> = {
  coordinates: 0,
  landmark: 0.004,
  postcode: 0.005,
  town: 0.006,
  state: 0.015,
};

/**
 * Spread approximate (area-level) matches around their centre so that different addresses in the
 * same town do not stack on one pin. Deterministic per address: the same text always lands on the
 * same point, unlike the previous Math.random() jitter.
 */
export function approximate(match: LocalMatch, seed: string): LocationCoordinates {
  const spread = SPREAD[match.level];
  const key = seed.trim().toLowerCase();
  const dLat = (hashString(key, 1) / 0xffffffff - 0.5) * spread;
  const dLng = (hashString(key, 2) / 0xffffffff - 0.5) * spread;
  return { lat: Number((match.lat + dLat).toFixed(5)), lng: Number((match.lng + dLng).toFixed(5)) };
}

function nearestTown(c: LocationCoordinates, maxKm: number): Entry | null {
  let best: Entry | null = null;
  let bestDist = maxKm;
  for (const e of getIndex().entries) {
    if (e.level !== 'town') continue;
    const d = distanceKm(c, e);
    if (d < bestDist) {
      best = e;
      bestDist = d;
    }
  }
  return best;
}

/** Instant autocomplete from the offline index (prefix, word-prefix and contained matches). */
export function searchLocal(query: string, limit = 8): LocalSuggestion[] {
  // Tokenizing first can turn the fractional part of a coordinate into a postcode.
  const point = readCoordinates(query);
  if (point) return [{ ...point, displayName: query.trim(), strong: true }];

  const tokens = tokenize(query);
  const q = tokens.join(' ');
  if (q.length < 2) return [];

  const padded = ` ${q} `;
  const scored: { entry: Entry; score: number }[] = [];
  for (const entry of getIndex().entries) {
    if (entry.hidden) continue;
    let score: number;
    if (entry.key === q) score = 0;
    else if (entry.key.startsWith(q)) score = 1;
    else if (` ${entry.key}`.includes(` ${q}`)) score = 2;
    else if (!entry.weak && padded.includes(` ${entry.key} `)) score = 3;
    else continue;
    scored.push({ entry, score });
  }

  // Closest name first ("Kuala Lumpur" before "Kuala Lumpur International Airport" for "kuala lump").
  scored.sort(
    (a, b) =>
      a.score - b.score ||
      a.entry.key.length - b.entry.key.length ||
      LEVEL_RANK[a.entry.level] - LEVEL_RANK[b.entry.level]
  );

  const results: LocalSuggestion[] = [];
  const isDuplicate = (c: LocationCoordinates) =>
    results.some((r) => Math.abs(r.lat - c.lat) < 0.003 && Math.abs(r.lng - c.lng) < 0.003);

  const postcode = tokens.find((t) => POSTCODE_RE.test(t));
  const postcodeCoords = postcode ? getCoordinatesFromPostcode(postcode) : null;
  if (postcode && postcodeCoords && isReasonableCoordinates(postcodeCoords.lat, postcodeCoords.lng)) {
    const town = nearestTown(postcodeCoords, 25);
    const label = town
      ? `${postcode} ${town.name}, ${town.state ?? ''}, Malaysia`.replace(', ,', ',')
      : `${postcode}, Malaysia`;
    results.push({ displayName: label, ...postcodeCoords, strong: q === postcode });
  }

  for (const { entry, score } of scored) {
    if (results.length >= limit) break;
    if (isDuplicate(entry)) continue;
    results.push({ displayName: entry.label, lat: entry.lat, lng: entry.lng, strong: score <= 1 });
  }

  return results;
}

/**
 * Komoot Photon client (OSM-backed, CORS enabled). Isomorphic: the browser calls it directly,
 * which removes the server-action + auth round trip that used to sit in front of every keystroke.
 */

const PHOTON_URL = 'https://photon.komoot.io';
/** Bias towards central Malaysia and hard-limit results to Southeast Asia. */
const BIAS = { lat: 4.2105, lon: 101.9758 };
const REGION_BBOX = '95,-11,145,22'; // minLon,minLat,maxLon,maxLat
const RESULT_LIMIT = 8;
const MAX_QUERY_LENGTH = 180;
const CACHE_MAX = 200;
export const DEFAULT_TIMEOUT_MS = 4000;

// Browsers forbid setting User-Agent (and extra headers would trigger a CORS preflight), so this is server only.
const SERVER_HEADERS: HeadersInit | undefined =
  typeof window === 'undefined'
    ? { Accept: 'application/json', 'User-Agent': 'SkyelementsApp/1.0 (internal-sales-dashboard)' }
    : undefined;

/** Strip unit/lot prefixes and venue words that confuse OSM text matching. */
export function cleanQueryForApi(raw: string): string {
  const cleaned = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/^(?:no\.?|lot|unit|blok|tingkat|level)\s*[\w\d/-]+[^,]*,/gi, '')
    .replace(/^(?:kedai\s+makan|restoran|warung)\s+/i, '')
    .replace(/,\s*malaysia\s*,?\s*malaysia/gi, ', Malaysia')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,]+|[\s,]+$/g, '');
  return (cleaned || raw.trim()).slice(0, MAX_QUERY_LENGTH);
}

const cacheKey = (q: string) => q.toLowerCase().replace(/\s+/g, ' ').trim();

// Small LRU of successful responses (an empty array is a valid, cacheable "no results").
const cache = new Map<string, LocationSuggestion[]>();

export function peekPhotonCache(query: string): LocationSuggestion[] | undefined {
  const key = cacheKey(cleanQueryForApi(query));
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
  }
  return hit;
}

function remember(key: string, value: LocationSuggestion[]) {
  cache.set(key, value);
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

interface PhotonProps {
  name?: string;
  housenumber?: string;
  street?: string;
  postcode?: string;
  city?: string;
  district?: string;
  locality?: string;
  state?: string;
  country?: string;
  osm_key?: string;
  osm_value?: string;
  osm_type?: string;
  osm_id?: number;
  website?: string;
  contact?: string;
  phone?: string;
  opening_hours?: string;
  cuisine?: string;
}

interface PhotonFeature {
  geometry?: { coordinates?: number[] };
  properties?: PhotonProps;
}

function buildDisplayName(p: PhotonProps): string {
  const street = p.street ? `${p.housenumber ? `${p.housenumber} ` : ''}${p.street}` : undefined;
  const area = p.city || p.district || p.locality;
  const areaWithPostcode = area ? `${p.postcode ? `${p.postcode} ` : ''}${area}` : p.postcode;

  const parts: string[] = [];
  for (const part of [p.name, street, areaWithPostcode, p.state, p.country]) {
    if (!part) continue;
    // Skip adjacent repeats such as "Kampar, Kampar".
    if (parts.length > 0 && parts[parts.length - 1].toLowerCase() === part.toLowerCase()) continue;
    parts.push(part);
  }
  return parts.join(', ');
}

function buildCategory(p: PhotonProps): string | undefined {
  const value = p.osm_value?.replace(/_/g, ' ').trim();
  if (!value) return undefined;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function parseFeatures(features: PhotonFeature[]): LocationSuggestion[] {
  const out: LocationSuggestion[] = [];
  const seen = new Set<string>();
  for (const f of features) {
    const c = f.geometry?.coordinates;
    if (!Array.isArray(c) || c.length < 2) continue;
    const norm = normalizeCoordinates(c[1], c[0]);
    if (!norm || !isReasonableCoordinates(norm.lat, norm.lng)) continue;

    const props = f.properties ?? {};
    const displayName = buildDisplayName(props);
    if (!displayName) continue;
    const dedupeKey = displayName.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push({
      displayName,
      name: props.name,
      lat: norm.lat,
      lng: norm.lng,
      category: buildCategory(props),
      street: props.street,
      housenumber: props.housenumber,
      postcode: props.postcode,
      city: props.city,
      district: props.district,
      locality: props.locality,
      state: props.state,
      country: props.country,
      website: props.website,
      phone: props.phone ?? props.contact,
      openingHours: props.opening_hours,
      cuisine: props.cuisine,
      osmType: props.osm_type,
      osmId: props.osm_id,
    });
  }
  return out;
}

async function photonFetch(
  url: string,
  signal: AbortSignal | undefined,
  timeoutMs: number
): Promise<PhotonFeature[] | null> {
  if (signal?.aborted) return null;

  // One controller merges the caller's signal with our own timeout.
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal, headers: SERVER_HEADERS });
    if (!res.ok) return null;
    const data = (await res.json()) as { features?: PhotonFeature[] };
    return Array.isArray(data?.features) ? data.features : [];
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export interface PhotonOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Forward search. Resolves to `null` on failure (network, timeout, abort, HTTP error) and to an
 * array (possibly empty) when Photon answered. Only answers are cached, never failures.
 */
export async function photonSearch(
  query: string,
  { signal, timeoutMs = DEFAULT_TIMEOUT_MS }: PhotonOptions = {}
): Promise<LocationSuggestion[] | null> {
  const q = cleanQueryForApi(query);
  if (q.length < 2) return [];

  const key = cacheKey(q);
  const cached = cache.get(key);
  if (cached) return cached;

  const params = new URLSearchParams({
    q,
    lat: String(BIAS.lat),
    lon: String(BIAS.lon),
    limit: String(RESULT_LIMIT),
    bbox: REGION_BBOX,
  });
  const features = await photonFetch(`${PHOTON_URL}/api/?${params}`, signal, timeoutMs);
  if (features === null) return null;

  const results = parseFeatures(features);
  remember(key, results);
  return results;
}

/** Reverse geocode a point to a readable label, or `null` if unavailable. */
export async function photonReverse(
  lat: number,
  lng: number,
  { signal, timeoutMs = 2500 }: PhotonOptions = {}
): Promise<string | null> {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lng), limit: '1' });
  const features = await photonFetch(`${PHOTON_URL}/reverse?${params}`, signal, timeoutMs);
  const props = features?.[0]?.properties;
  return props ? buildDisplayName(props) || null : null;
}

/**
 * Geocoding entry points shared by the browser (pickers, map drawer) and the server (sales actions).
 *
 * Strategy, ordered by cost:
 *  1. Embedded coordinates / map URLs                     (instant)
 *  2. Place-name-only input (town, landmark, postcode...) (instant, offline index)
 *  3. Street-level input -> Photon, sanity-checked against the offline anchor (network, bounded)
 *  4. Offline area match as a deterministic fallback      (instant)
 */

export type { LocationCoordinates, LocationSuggestion };

const MAX_ATTEMPTS = 3;
const DEFAULT_DEADLINE_MS = 5000;
const MIN_ATTEMPT_MS = 300;

export interface GeocodeOptions {
  signal?: AbortSignal;
  /** Total time budget for all network attempts. */
  deadlineMs?: number;
}

/** Full address first, then without the leading business/unit fragment, then district + state. */
function buildQueries(text: string): string[] {
  const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
  const candidates = [text];
  if (parts.length > 1) candidates.push(parts.slice(1).join(', '));
  if (parts.length >= 3) candidates.push(parts.slice(-2).join(', '));

  const seen = new Set<string>();
  const queries: string[] = [];
  for (const q of candidates) {
    const key = cleanQueryForApi(q).toLowerCase();
    if (key.length < 2 || seen.has(key)) continue;
    seen.add(key);
    queries.push(q);
  }
  return queries.slice(0, MAX_ATTEMPTS);
}

/** Reject remote hits that land far from the town/landmark the address itself names. */
function isPlausible(hit: LocationCoordinates, anchor: LocalMatch | null): boolean {
  const tolerance = anchor ? ANCHOR_TOLERANCE_KM[anchor.level] : undefined;
  return tolerance === undefined || distanceKm(anchor!, hit) <= tolerance;
}

async function geocodeRemote(
  text: string,
  anchor: LocalMatch | null,
  { signal, deadlineMs = DEFAULT_DEADLINE_MS }: GeocodeOptions
): Promise<LocationCoordinates | null> {
  const deadline = Date.now() + deadlineMs;

  for (const query of buildQueries(text)) {
    const remaining = deadline - Date.now();
    if (remaining < MIN_ATTEMPT_MS || signal?.aborted) break;

    const results = await photonSearch(query, { signal, timeoutMs: remaining });
    // A failed request (timeout/network) will not be fixed by a coarser query, so stop early.
    if (results === null) break;

    const hit = results.find((r) => isPlausible(r, anchor));
    if (hit) return { lat: hit.lat, lng: hit.lng };
  }
  return null;
}

/**
 * Resolve an address to coordinates. Returns null only when nothing could be matched at all.
 */
export async function geocodeAddress(
  address: string,
  options: GeocodeOptions = {}
): Promise<LocationCoordinates | null> {
  const text = address?.trim();
  if (!text) return null;

  const local = resolveLocally(text);
  if (local?.exact) return { lat: local.lat, lng: local.lng };

  const remote = await geocodeRemote(text, local, options);
  if (remote) return remote;

  return local ? approximate(local, text) : null;
}

const MAX_SUGGESTIONS = 8;

const isNear = (a: LocationSuggestion, b: LocationSuggestion) =>
  Math.abs(a.lat - b.lat) < 0.003 && Math.abs(a.lng - b.lng) < 0.003;

/**
 * Combine offline and remote autocomplete results: confident offline hits first (they are instant
 * and usually exactly what was typed), then Photon, then weaker offline hits.
 *
 * Duplicates are removed by name. Offline/remote pairs that point at the same spot are also
 * collapsed, but two remote results close together (e.g. two shops in one mall) are both kept.
 */
export function mergeSuggestions(
  local: LocalSuggestion[],
  remote: LocationSuggestion[],
  limit = MAX_SUGGESTIONS
): LocationSuggestion[] {
  const ordered = [
    ...local.filter((s) => s.strong).slice(0, 3).map((s) => ({ s, fromLocal: true })),
    ...remote.map((s) => ({ s, fromLocal: false })),
    ...local.filter((s) => !s.strong).map((s) => ({ s, fromLocal: true })),
  ];

  const out: { s: LocationSuggestion; fromLocal: boolean }[] = [];
  const names = new Set<string>();
  for (const item of ordered) {
    const name = item.s.displayName.toLowerCase();
    if (names.has(name)) continue;
    if (out.some((o) => o.fromLocal !== item.fromLocal && isNear(o.s, item.s))) continue;
    names.add(name);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out.map(({ s }) => s);
}
