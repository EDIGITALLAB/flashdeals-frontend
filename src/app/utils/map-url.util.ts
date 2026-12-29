import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

const UNIT_OR_BUILDING_PREFIX =
  /^(?:shop|flat|plot|room|door|h\.?\s*no|house|suite|unit|stall|gala|booth|office|cabin|showroom|chamber|floor|basement|ground\s+floor|\d+(?:st|nd|rd|th)\s+floor|no\.?\s*\d+|#?\d+[a-z/-]*)\b/i;

const VAGUE_GENERIC_SEGMENT =
  /^(?:main\s+market|main\s+bazaar|local\s+market|near\s+.*|opp(?:osite)?\.?\s+.*|behind\s+.*|beside\s+.*|in\s+front\s+of\s+.*)$/i;

const ROAD_OR_LOCALITY_HINT =
  /\b(?:road|rd|marg|street|st|lane|avenue|ave|highway|nh|block|sector|phase|stage|extension|extn|nagar|colony|layout|enclave|vihar|puram|chowk|circle|cross|bypass|ring|indiranagar|koramangala)\b/i;

/**
 * Strips shop/flat/building prefixes and vague labels from a multi-part street address
 * so Google Maps embed resolves to a single spotlit pin rather than multi-result search.
 */
export function extractPinFriendlyAddress(rawAddress: string | null | undefined): string {
  const clean = (rawAddress || '').trim();
  if (!clean) return '';

  const segments = clean
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((seg) => !UNIT_OR_BUILDING_PREFIX.test(seg) && !VAGUE_GENERIC_SEGMENT.test(seg));

  if (segments.length === 0) {
    return '';
  }

  const roadAndArea = segments.filter((seg) => ROAD_OR_LOCALITY_HINT.test(seg));
  if (roadAndArea.length > 0) {
    return roadAndArea.join(', ');
  }

  return segments[segments.length - 1];
}

/**
 * Resolves a Google Maps query string from a custom Google Maps URL or address parts.
 */
export function resolveMapEmbedQuery(
  rawUrl: string | null | undefined,
  addressParts: Array<string | null | undefined>
): string {
  const url = (rawUrl || '').trim();
  if (url) {
    const pinCoordMatch = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (pinCoordMatch) {
      return `${pinCoordMatch[1]},${pinCoordMatch[2]}`;
    }
    const coordMatch = url.match(/(?:@|[?&](?:q|ll|query)=)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (coordMatch) {
      return `${coordMatch[1]},${coordMatch[2]}`;
    }
    const placeMatch = url.match(/\/maps\/place\/([^/?#]+)/i);
    if (placeMatch) {
      try {
        const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
        if (decoded && !/^https?:\/\//i.test(decoded)) {
          return decoded;
        }
      } catch {
        // ignore malformed percent encoding
      }
    }
    const queryParamMatch = url.match(/[?&](?:q|query)=([^&#]+)/i);
    if (queryParamMatch) {
      try {
        const decoded = decodeURIComponent(queryParamMatch[1].replace(/\+/g, ' ')).trim();
        if (decoded && !/^https?:\/\//i.test(decoded)) {
          return decoded;
        }
      } catch {
        // ignore malformed percent encoding
      }
    }
    if (!/^https?:\/\//i.test(url)) {
      return url;
    }
  }

  const seen = new Set<string>();
  const cleanParts: string[] = [];
  for (const part of addressParts) {
    const trimmed = (part || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleanParts.push(trimmed);
    }
  }
  return cleanParts.length > 0 ? cleanParts.join(', ') : 'Bengaluru, Karnataka, India';
}

export function buildGoogleMapsEmbedUrl(sanitizer: DomSanitizer, query: string): SafeResourceUrl {
  const encoded = encodeURIComponent(query || 'Bengaluru');
  return sanitizer.bypassSecurityTrustResourceUrl(`https://maps.google.com/maps?q=${encoded}&t=m&z=15&output=embed`);
}

export function openGoogleMapsDirections(customUrl: string | null | undefined, fallbackQuery: string): void {
  const trimmed = (customUrl || '').trim();
  if (trimmed && /^https?:\/\//i.test(trimmed)) {
    window.open(trimmed, '_blank');
    return;
  }
  const encoded = encodeURIComponent(fallbackQuery || 'Bengaluru, Karnataka, India');
  window.open(`https://www.google.com/maps/search/?api=1&query=${encoded}`, '_blank');
}
