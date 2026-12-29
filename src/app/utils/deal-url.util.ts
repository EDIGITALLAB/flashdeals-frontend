const MASK16 = 0xffffn;
const MASK24 = 0xffffffn;
const MASK32 = 0xffffffffn;
const MOD36_5 = 60466176n; // 36^5
const FEISTEL_KEYS = [0x6b29c1n, 0xa35d7en, 0x4f81a9n, 0xd72e3bn] as const;

function feistelRound(half24: bigint, key: bigint): bigint {
  const x = ((half24 ^ key) * 0x9e3779b1n) & MASK32;
  return (x ^ (x >> 11n)) & MASK24;
}

function integrityTag(id: bigint): bigint {
  return ((id * 0x45d9f3bn) ^ (id >> 7n) ^ 0xa7c3n) & MASK16;
}

function signatureForCipher(cipher48: bigint): string {
  const sig = ((cipher48 * 0x5bd1e995n) ^ 0xa3c59ac3n) % MOD36_5;
  return sig.toString(36).padStart(5, '0');
}

function parseBase36BigInt(str: string): bigint | null {
  let acc = 0n;
  for (const ch of str.toLowerCase()) {
    const digit = parseInt(ch, 36);
    if (Number.isNaN(digit) || digit < 0 || digit >= 36) {
      return null;
    }
    acc = acc * 36n + BigInt(digit);
  }
  return acc;
}

/**
 * Encodes a numeric dealId into a fixed 18-character e-commerce style alphanumeric code (e.g. "itm0a9f2k7x4m8p1c3q").
 */
export function encodeDealToken(dealId: number): string {
  const safeId = Math.max(1, Math.floor(Number(dealId) || 1));
  const idBig = BigInt(safeId) & MASK32;
  const packed = (integrityTag(idBig) << 32n) | idBig;

  let left = (packed >> 24n) & MASK24;
  let right = packed & MASK24;
  for (const key of FEISTEL_KEYS) {
    const nextLeft = right;
    const nextRight = (left ^ feistelRound(right, key)) & MASK24;
    left = nextLeft;
    right = nextRight;
  }

  const cipher48 = (left << 24n) | right;
  const body = cipher48.toString(36).padStart(10, '0');
  const sig = signatureForCipher(cipher48);
  return `itm${body}${sig}`;
}

/**
 * Decodes either a new alphanumeric deal token ("itm...") or a legacy numeric ID ("74") back to dealId.
 */
export function decodeDealToken(rawToken: string | null | undefined): number | null {
  const clean = (rawToken || '').trim();
  if (!clean) return null;

  if (/^\d+$/.test(clean)) {
    const num = Number(clean);
    return Number.isSafeInteger(num) && num > 0 ? num : null;
  }

  if (!/^itm[0-9a-z]{15}$/i.test(clean)) {
    return null;
  }

  const body = clean.slice(3, 13).toLowerCase();
  const sig = clean.slice(13, 18).toLowerCase();
  const cipher48 = parseBase36BigInt(body);
  if (cipher48 === null) {
    return null;
  }

  if (signatureForCipher(cipher48) !== sig) {
    return null;
  }

  let left = (cipher48 >> 24n) & MASK24;
  let right = cipher48 & MASK24;
  for (let i = FEISTEL_KEYS.length - 1; i >= 0; i--) {
    const prevRight = left;
    const prevLeft = (right ^ feistelRound(left, FEISTEL_KEYS[i])) & MASK24;
    left = prevLeft;
    right = prevRight;
  }

  const packed = (left << 24n) | right;
  const tag = (packed >> 32n) & MASK16;
  const decodedId = packed & MASK32;
  if (decodedId <= 0n || tag !== integrityTag(decodedId)) {
    return null;
  }
  return Number(decodedId);
}

export function slugifyDealTitle(title: string | null | undefined, maxLen: number = 70): string {
  const raw = (title || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!raw) return '';
  if (raw.length <= maxLen) return raw;
  const clipped = raw.slice(0, maxLen);
  const lastDash = clipped.lastIndexOf('-');
  return lastDash > 20 ? clipped.slice(0, lastDash) : clipped;
}

function fnv1a64(input: string, seed: bigint): bigint {
  let hash = seed;
  for (let i = 0; i < input.length; i++) {
    hash ^= BigInt(input.charCodeAt(i));
    hash = (hash * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return hash;
}

/**
 * Computes a deterministic 16-character Flipkart-style uppercase alphanumeric variant PID (e.g. "FD8K2M9X4P1Q7W3R").
 */
export function encodeVariantPid(
  dealId: number,
  color?: string | null,
  size?: string | null
): string {
  const c = (color || '').trim().toLowerCase();
  const s = (size || '').trim().toLowerCase();
  const payload = `${Math.max(1, Math.floor(Number(dealId) || 1))}|${c}|${s}`;
  const h1 = fnv1a64(payload, 0xcbf29ce484222325n);
  const h2 = fnv1a64(`${s}:${c}:${dealId}`, 0x84222325cbf29ce4n);
  const part1 = (h1 % 2176782336n).toString(36).padStart(6, '0'); // 36^6
  const part2 = (h2 % 2821109907456n).toString(36).padStart(8, '0'); // 36^8
  return `FD${part1}${part2}`.toUpperCase();
}

/**
 * Builds routerLink segments for a deal: ['/deal-details', slug, 'p', token] or ['/deal-details', 'p', token].
 */
export function buildDealLinkSegments(dealId: number, title?: string | null): string[] {
  const token = encodeDealToken(dealId);
  const slug = slugifyDealTitle(title);
  return slug ? ['/deal-details', slug, 'p', token] : ['/deal-details', 'p', token];
}

/**
 * Builds variant-aware Flipkart-style route segments + query params including brand, title, colour, size, and PID.
 */
export function buildDealVariantUrl(
  dealId: number,
  options: {
    title?: string | null;
    brand?: string | null;
    color?: string | null;
    size?: string | null;
  }
): { segments: string[]; queryParams: Record<string, string> } {
  const token = encodeDealToken(dealId);
  const brandSlug = slugifyDealTitle(options.brand, 30);
  const titleSlug = slugifyDealTitle(options.title, 64);
  const colorSlug = slugifyDealTitle(options.color, 30);
  const sizeSlug = slugifyDealTitle(options.size, 24);

  const slugParts: string[] = [];
  if (brandSlug && titleSlug && !titleSlug.startsWith(brandSlug)) {
    slugParts.push(brandSlug);
  }
  if (titleSlug) {
    slugParts.push(titleSlug);
  } else if (brandSlug) {
    slugParts.push(brandSlug);
  }
  if (colorSlug && !titleSlug.endsWith(colorSlug)) {
    slugParts.push(colorSlug);
  }
  if (sizeSlug && !titleSlug.endsWith(sizeSlug)) {
    slugParts.push(sizeSlug);
  }

  const fullSlug = slugParts.join('-');
  const segments = fullSlug ? ['/deal-details', fullSlug, 'p', token] : ['/deal-details', 'p', token];

  const queryParams: Record<string, string> = {
    pid: encodeVariantPid(dealId, options.color, options.size),
  };
  const cleanColor = (options.color || '').trim();
  const cleanSize = (options.size || '').trim();
  if (cleanColor) {
    queryParams['color'] = cleanColor;
  }
  if (cleanSize) {
    queryParams['size'] = cleanSize;
  }

  return { segments, queryParams };
}
