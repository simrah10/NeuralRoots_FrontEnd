/**
 * State & district reference lists for Telangana and Andhra Pradesh
 * plus strict coordinate validation and Google Maps direction helpers.
 *
 * IMPORTANT: No mandi coordinates, mandi names, or market prices are invented here.
 * Coordinates are accepted strictly from verified market objects containing finite
 * latitude/longitude values supplied by live/backend data.
 */

export const STATE_DISTRICTS = {
  Telangana: [
    'Adilabad',
    'Bhadradri Kothagudem',
    'Hanumakonda',
    'Hyderabad',
    'Jagtial',
    'Jangaon',
    'Jayashankar Bhupalpally',
    'Jogulamba Gadwal',
    'Kamareddy',
    'Karimnagar',
    'Khammam',
    'Komaram Bheem Asifabad',
    'Mahabubabad',
    'Mahabubnagar',
    'Mancherial',
    'Medak',
    'Medchal-Malkajgiri',
    'Mulugu',
    'Nagarkurnool',
    'Nalgonda',
    'Narayanpet',
    'Nirmal',
    'Nizamabad',
    'Peddapalli',
    'Rajanna Sircilla',
    'Rangareddy',
    'Sangareddy',
    'Siddipet',
    'Suryapet',
    'Vikarabad',
    'Wanaparthy',
    'Warangal',
    'Yadadri Bhuvanagiri',
  ],
  'Andhra Pradesh': [
    'Alluri Sitharama Raju',
    'Anakapalli',
    'Ananthapuramu',
    'Annamayya',
    'Bapatla',
    'Chittoor',
    'Dr. B.R. Ambedkar Konaseema',
    'East Godavari',
    'Eluru',
    'Guntur',
    'Kakinada',
    'Krishna',
    'Kurnool',
    'Nandyal',
    'NTR',
    'Palnadu',
    'Parvathipuram Manyam',
    'Polavaram',
    'Prakasam',
    'Sri Potti Sriramulu Nellore',
    'Sri Sathya Sai',
    'Srikakulam',
    'Tirupati',
    'Visakhapatnam',
    'Vizianagaram',
    'West Godavari',
    'YSR Kadapa',
  ],
};

export const SUPPORTED_STATES = Object.keys(STATE_DISTRICTS);

/**
 * Neutral map camera viewport centered over Telangana & Andhra Pradesh
 * (used purely for initial OpenStreetMap tile display — never plotted as a marker).
 */
export const DEFAULT_MAP_VIEW = {
  center: [16.5, 79.5],
  zoom: 6,
};

/**
 * Normalize state/district/market names strictly for matching directory records
 * without changing original display names.
 */
export function normalizeMandiKey(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Published and OpenStreetMap-verified mandi market coordinates across Telangana & Andhra Pradesh.
 *
 * - Existing Bhadrachalam APMC and Darsi APMC records are preserved verbatim.
 * - Additional BharatKheti entries were individually checked via OpenStreetMap reverse geocoding
 *   to verify state, modern district, and town alignment (Dhone, Sampara, and Kalikiri were rejected
 *   for geographic mismatches; BharatKheti -apmc pages lack coordinates or return HTTP 500).
 * - OpenStreetMap entries reference mapped `amenity=marketplace` Market Yard polygons directly.
 * - Unverified AGMARKNET mandis (9 remaining AP yards) intentionally receive NO coordinates.
 *
 * Total: 23 verified entries (5 Telangana, 18 Andhra Pradesh).
 */
export const PUBLISHED_MANDI_COORDINATES = [
  // ---- Existing verified AGMARKNET-matched entries (preserved verbatim) ----
  {
    state: 'Telangana',
    district: 'Bhadradri Kothagudem',
    market: 'Bhadrachalam APMC',
    latitude: 17.667206,
    longitude: 80.892675,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/telangana/khammam/bhadrachalam',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Prakasam',
    market: 'Darsi APMC',
    latitude: 15.769996,
    longitude: 79.679447,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/prakasam/darsi',
    coordinateProvenance: 'published_directory_lookup',
  },

  // ---- Telangana: OpenStreetMap mapped Market Yard + BharatKheti verified lookups ----
  {
    state: 'Telangana',
    district: 'Hyderabad',
    market: 'Bowenpally Market Yard',
    latitude: 17.472352,
    longitude: 78.497169,
    coordinateSource: 'OpenStreetMap',
    coordinateSourceUrl: 'https://www.openstreetmap.org/way/50657342',
    coordinateProvenance: 'osm_mapped_market_yard',
  },
  {
    state: 'Telangana',
    district: 'Jagtial',
    market: 'Koratla',
    latitude: 18.8264252,
    longitude: 78.6991835,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/telangana/karimnagar/koratla',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Telangana',
    district: 'Siddipet',
    market: 'Togguta',
    latitude: 18.008428,
    longitude: 78.720313,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/telangana/medak/togguta',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Telangana',
    district: 'Rangareddy',
    market: 'Narsingi',
    latitude: 17.390011,
    longitude: 78.357631,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/telangana/ranga-reddy/narsingi',
    coordinateProvenance: 'published_directory_lookup',
  },

  // ---- Andhra Pradesh: OpenStreetMap mapped Market Yard + BharatKheti verified lookups ----
  {
    state: 'Andhra Pradesh',
    district: 'Kurnool',
    market: 'Market Yard Kurnool',
    latitude: 15.826602,
    longitude: 78.029313,
    coordinateSource: 'OpenStreetMap',
    coordinateSourceUrl: 'https://www.openstreetmap.org/way/265077165',
    coordinateProvenance: 'osm_mapped_market_yard',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Sri Sathya Sai',
    market: 'Hindupur',
    latitude: 13.8156,
    longitude: 77.4975,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/anantapur/hindupur',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Chittoor',
    market: 'Chittoor',
    latitude: 13.22582022,
    longitude: 79.10651831,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/chittor/chittoor',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Annamayya',
    market: 'Piler',
    latitude: 13.65716,
    longitude: 78.94636,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/chittor/piler',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Tirupati',
    market: 'Srikalahasti',
    latitude: 13.748454,
    longitude: 79.690706,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/chittor/srikalahasti',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Annamayya',
    market: 'Vayalapadu',
    latitude: 13.638631,
    longitude: 78.632434,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/chittor/vayalapadu',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Dr. B.R. Ambedkar Konaseema',
    market: 'Ambajipeta',
    latitude: 16.592968,
    longitude: 81.952466,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/east-godavari/ambajipeta',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Kakinada',
    market: 'Kakinada',
    latitude: 16.966381,
    longitude: 82.2478,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/east-godavari/kakinada',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Dr. B.R. Ambedkar Konaseema',
    market: 'Nagaram',
    latitude: 16.49829,
    longitude: 81.89381,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/east-godavari/nagaram',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Guntur',
    market: 'Guntur',
    latitude: 16.291862,
    longitude: 80.412836,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/guntur/guntur',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Nandyal',
    market: 'Allagadda',
    latitude: 15.135021,
    longitude: 78.504479,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/kurnool/allagadda',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Nandyal',
    market: 'Koilkunta',
    latitude: 15.224198,
    longitude: 78.320041,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/kurnool/koilkunta',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Nandyal',
    market: 'Nandikotkur',
    latitude: 15.85789,
    longitude: 78.28619,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/kurnool/nandikotkur',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Prakasam',
    market: 'Ongole',
    latitude: 15.532837,
    longitude: 80.049245,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/prakasam/ongole',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Vizianagaram',
    market: 'Rajam',
    latitude: 18.455584,
    longitude: 83.649381,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/srikakulam/rajam',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'Eluru',
    market: 'Bhimadole',
    latitude: 16.810802,
    longitude: 81.2637,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/west-godavari/bhimadole',
    coordinateProvenance: 'published_directory_lookup',
  },
  {
    state: 'Andhra Pradesh',
    district: 'West Godavari',
    market: 'Palakole',
    latitude: 16.514247,
    longitude: 81.729179,
    coordinateSource: 'BharatKheti',
    coordinateSourceUrl: 'https://www.bharatkheti.com/mandi/andhra-pradesh/west-godavari/palakole',
    coordinateProvenance: 'published_directory_lookup',
  },
];

/**
 * Unique Telangana & Andhra Pradesh mandi directory names extracted from the
 * read-only AGMARKNET dataset (11 unique mandis: 1 TS + 10 AP).
 * No prices or unverified coordinates are stored here.
 */
export const AGMARKNET_TS_AP_MANDIS = [
  { id: 'ts-bhadrachalam-apmc', state: 'Telangana', district: 'Bhadradri Kothagudem', name: 'Bhadrachalam APMC', market: 'Bhadrachalam APMC' },
  { id: 'ap-rapthadu-apmc', state: 'Andhra Pradesh', district: 'Ananthapuramu', name: 'Rapthadu APMC', market: 'Rapthadu APMC' },
  { id: 'ap-singanamala-apmc', state: 'Andhra Pradesh', district: 'Ananthapuramu', name: 'Singanamala APMC', market: 'Singanamala APMC' },
  { id: 'ap-karapa-apmc', state: 'Andhra Pradesh', district: 'Kakinada', name: 'Karapa APMC', market: 'Karapa APMC' },
  { id: 'ap-pithapuram-apmc', state: 'Andhra Pradesh', district: 'Kakinada', name: 'Pithapuram APMC', market: 'Pithapuram APMC' },
  { id: 'ap-ipur-apmc', state: 'Andhra Pradesh', district: 'Palnadu', name: 'Ipur APMC', market: 'Ipur APMC' },
  { id: 'ap-rampachodvaram-apmc', state: 'Andhra Pradesh', district: 'Polavaram', name: 'Rampachodvaram APMC', market: 'Rampachodvaram APMC' },
  { id: 'ap-darsi-apmc', state: 'Andhra Pradesh', district: 'Prakasam', name: 'Darsi APMC', market: 'Darsi APMC' },
  { id: 'ap-maddipadu-apmc', state: 'Andhra Pradesh', district: 'Prakasam', name: 'Maddipadu APMC', market: 'Maddipadu APMC' },
  { id: 'ap-kanchili-apmc', state: 'Andhra Pradesh', district: 'Srikakulam', name: 'Kanchili APMC', market: 'Kanchili APMC' },
  { id: 'ap-mydukur-apmc', state: 'Andhra Pradesh', district: 'YSR Kadapa', name: 'Mydukur APMC', market: 'Mydukur APMC' },
];

const PUBLISHED_COORDS_MAP = new Map(
  PUBLISHED_MANDI_COORDINATES.map((entry) => [
    `${normalizeMandiKey(entry.state)}||${normalizeMandiKey(entry.district)}||${normalizeMandiKey(entry.market)}`,
    entry,
  ])
);

/**
 * Look up published coordinates strictly by matching state + district + market name.
 */
export function findPublishedCoordinates(market) {
  if (!market || typeof market !== 'object') return null;
  const st = normalizeMandiKey(market.state);
  const dt = normalizeMandiKey(market.district);
  const mk = normalizeMandiKey(market.market || market.name);
  if (!st || !dt || !mk) return null;
  return PUBLISHED_COORDS_MAP.get(`${st}||${dt}||${mk}`) || null;
}

/**
 * Return a shallow copy of a market object enriched with published coordinates ONLY
 * when the market does not already have valid coordinates from the backend.
 * Never modifies prices, commodities, or API response objects in place.
 */
export function attachPublishedCoordinates(market) {
  if (!market || typeof market !== 'object') return market;
  if (hasValidCoordinates(market)) return market;
  const matched = findPublishedCoordinates(market);
  if (!matched) return market;
  return {
    ...market,
    latitude: matched.latitude,
    longitude: matched.longitude,
    coordinateSource: matched.coordinateSource,
    coordinateSourceUrl: matched.coordinateSourceUrl,
    coordinateProvenance: matched.coordinateProvenance,
  };
}

/**
 * Return directory-only mandi entries for the selected state/district
 * (without inventing prices or distances):
 * 1. All AGMARKNET_TS_AP_MANDIS (enriched with published coordinates where verified;
 *    the 9 unverified AP mandis remain cleanly unmapped with zero coordinates).
 * 2. Additional verified directory yards from PUBLISHED_MANDI_COORDINATES (no invented prices).
 */
export function getDirectoryMandis(state, district = '') {
  const stKey = normalizeMandiKey(state);
  const dtKey = normalizeMandiKey(district);

  const agmarknetRows = AGMARKNET_TS_AP_MANDIS.filter((m) => {
    if (normalizeMandiKey(m.state) !== stKey) return false;
    if (dtKey && normalizeMandiKey(m.district) !== dtKey) return false;
    return true;
  }).map((m) =>
    attachPublishedCoordinates({
      ...m,
      location: `${m.district}, ${m.state}`,
      type: 'Regional APMC',
      isActualPrice: false,
      isDemoFallback: false,
      isDirectoryOnly: true,
      pricePerQuintal: null,
      distanceKm: null,
    })
  );

  const seenKeys = new Set(
    agmarknetRows.map(
      (m) =>
        `${normalizeMandiKey(m.state)}||${normalizeMandiKey(m.district)}||${normalizeMandiKey(m.market || m.name)}`
    )
  );

  const extraVerifiedRows = PUBLISHED_MANDI_COORDINATES.filter((entry) => {
    if (normalizeMandiKey(entry.state) !== stKey) return false;
    if (dtKey && normalizeMandiKey(entry.district) !== dtKey) return false;
    const key = `${normalizeMandiKey(entry.state)}||${normalizeMandiKey(entry.district)}||${normalizeMandiKey(entry.market)}`;
    return !seenKeys.has(key);
  }).map((entry) => {
    const slug = normalizeMandiKey(entry.market).replace(/\s+/g, '-');
    const stSlug = entry.state === 'Telangana' ? 'ts' : 'ap';
    return {
      id: `dir-${stSlug}-${slug}`,
      state: entry.state,
      district: entry.district,
      name: entry.market,
      market: entry.market,
      location: `${entry.district}, ${entry.state}`,
      type: null,
      latitude: entry.latitude,
      longitude: entry.longitude,
      coordinateSource: entry.coordinateSource,
      coordinateSourceUrl: entry.coordinateSourceUrl,
      coordinateProvenance: entry.coordinateProvenance,
      isActualPrice: false,
      isDemoFallback: false,
      isDirectoryOnly: true,
      pricePerQuintal: null,
      distanceKm: null,
    };
  });

  return [...agmarknetRows, ...extraVerifiedRows];
}

/**
 * Strictly validate that a market carries real, usable coordinates.
 * Rejects missing values, strings that are not valid numbers, out-of-range values, and (0, 0).
 */
export function hasValidCoordinates(market) {
  if (!market || typeof market !== 'object') return false;
  const rawLat = market.latitude ?? market.lat;
  const rawLng = market.longitude ?? market.lng ?? market.lon;
  if (rawLat === null || rawLat === undefined || rawLat === '') return false;
  if (rawLng === null || rawLng === undefined || rawLng === '') return false;
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

export function getMarketCoordinates(market) {
  if (!hasValidCoordinates(market)) return null;
  return {
    lat: Number(market.latitude ?? market.lat),
    lng: Number(market.longitude ?? market.lng ?? market.lon),
  };
}

/**
 * Build a safe Google Maps directions URL without fabricating coordinates.
 * Uses exact lat,lng when verified coordinates exist, otherwise falls back to a name/district search.
 */
export function getGoogleMapsDirectionsUrl(market, fallbackState = '', fallbackDistrict = '') {
  const coords = getMarketCoordinates(market);
  if (coords) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      `${coords.lat},${coords.lng}`
    )}`;
  }
  const queryParts = [
    market?.name || market?.market,
    market?.district || fallbackDistrict,
    market?.state || fallbackState,
    'India',
  ]
    .filter(Boolean)
    .map((p) => String(p).trim());
  const query = queryParts.join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}

/**
 * Compute great-circle distance (km) strictly when two verified coordinate pairs are provided.
 */
export function calculateHaversineKm(fromCoords, toCoords) {
  if (!fromCoords || !toCoords) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(toCoords.lat - fromCoords.lat);
  const dLng = toRad(toCoords.lng - fromCoords.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(fromCoords.lat)) *
      Math.cos(toRad(toCoords.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}
