import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import {
  MapPin,
  Navigation,
  AlertCircle,
  Scale,
  RefreshCw,
  Info,
  CheckCircle2,
  Loader2,
  Sprout,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { api } from '../services/api';
import { enrichMarketWithPriceFallback } from '../services/marketPriceService';
import { formatCurrency } from '../utils/formatters';
import {
  STATE_DISTRICTS,
  SUPPORTED_STATES,
  DEFAULT_MAP_VIEW,
  hasValidCoordinates,
  getMarketCoordinates,
  getGoogleMapsDirectionsUrl,
  attachPublishedCoordinates,
  getDirectoryMandis,
  normalizeMandiKey,
} from '../data/mandiLocationsData';
import {
  resolveDistanceAndTransport,
  formatDistanceKm,
  formatTransportCost,
} from '../utils/distanceTransport';
import SampleDataBanner from '../components/SampleDataBanner';
import ListenButton from '../components/ListenButton';
import MarketPriceDisplay from '../components/MarketPriceDisplay';
import { EmptyState } from '../components/EmptyState';

function createMandiIcon(isSelected, isLive) {
  const size = isSelected ? 34 : 26;
  const anchor = size / 2;
  const html = isLive
    ? `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:${isSelected ? '#D9A441' : '#174D36'};border:3px solid ${isSelected ? '#174D36' : '#FFFFFF'};box-shadow:0 3px 10px rgba(23,77,54,0.38);"></span>`
    : `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:${isSelected ? '#FFF4D8' : '#F4F8F4'};border:3px solid ${isSelected ? '#D9A441' : '#258653'};box-shadow:0 3px 10px rgba(23,77,54,0.28);"><span style="width:${isSelected ? 10 : 8}px;height:${isSelected ? 10 : 8}px;border-radius:50%;background:${isSelected ? '#174D36' : '#258653'};"></span></span>`;
  return L.divIcon({
    className: 'mandi-div-icon',
    html,
    iconSize: [size, size],
    iconAnchor: [anchor, anchor],
    popupAnchor: [0, -anchor],
  });
}

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitialState(cropInput) {
  const s = (cropInput?.state || '').trim();
  if (s && SUPPORTED_STATES.includes(s)) return s;
  return 'Andhra Pradesh';
}

export default function MandiMapPage() {
  const { cropInput, activeCrop, backendOnline } = useApp();
  const { t } = useI18n();
  const [searchParams] = useSearchParams();

  const initialQueryState = (searchParams.get('state') || '').trim();
  const initialQueryDistrict = (searchParams.get('district') || '').trim();
  const initialQueryMarket = (searchParams.get('market') || '').trim();

  const [selectedState, setSelectedState] = useState(() =>
    SUPPORTED_STATES.includes(initialQueryState) ? initialQueryState : getInitialState(cropInput)
  );
  const [selectedDistrict, setSelectedDistrict] = useState(() => {
    const st = SUPPORTED_STATES.includes(initialQueryState)
      ? initialQueryState
      : getInitialState(cropInput);
    if (initialQueryDistrict && (STATE_DISTRICTS[st] || []).includes(initialQueryDistrict)) {
      return initialQueryDistrict;
    }
    const dt = (cropInput?.district || '').trim();
    if (!initialQueryState && dt && (STATE_DISTRICTS[st] || []).includes(dt)) return dt;
    return '';
  });
  const pendingMarketKeyRef = useRef(normalizeMandiKey(initialQueryMarket));

  const [extraCatalog, setExtraCatalog] = useState({});
  const [markets, setMarkets] = useState([]);
  const [dataSourceMode, setDataSourceMode] = useState('sample'); // live | mixed | sample
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [selectedMarketId, setSelectedMarketId] = useState(null);
  const [referenceCoords, setReferenceCoords] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const markersByIdRef = useRef(new Map());
  const boundsKeyRef = useRef('');
  const selectedMarketIdRef = useRef(null);

  // Build state -> districts list dynamically merging official TS/AP lists with any backend markets
  const stateDistrictMap = useMemo(() => {
    const merged = {};
    Object.entries(STATE_DISTRICTS).forEach(([st, list]) => {
      merged[st] = [...list];
    });
    Object.entries(extraCatalog).forEach(([st, list]) => {
      if (!merged[st]) merged[st] = [];
      list.forEach((d) => {
        if (d && !merged[st].includes(d)) merged[st].push(d);
      });
      merged[st].sort((a, b) => a.localeCompare(b));
    });
    return merged;
  }, [extraCatalog]);

  const stateOptions = useMemo(() => Object.keys(stateDistrictMap), [stateDistrictMap]);
  const districtOptions = useMemo(
    () => stateDistrictMap[selectedState] || [],
    [stateDistrictMap, selectedState]
  );

  // Fetch unified directory from backend GET /api/mandi/directory (discovers TS, AP, Punjab & any imported state dynamically)
  useEffect(() => {
    if (!backendOnline) return;
    let cancelled = false;
    api
      .getMandiDirectory({ includeUnmapped: true })
      .then((res) => {
        if (cancelled || !res?.districtsByState) return;
        setExtraCatalog(res.districtsByState);
      })
      .catch(() => {
        // Static TS/AP districts remain available
      });
    return () => {
      cancelled = true;
    };
  }, [backendOnline]);

  // Fetch markets for selected state/district from unified GET /api/mandi/directory
  // (merges 23 verified coordinates + 9 unmapped AP mandis + real AGMARKNET prices with deterministic fallback)
  const mapCropId = activeCrop?.id || cropInput?.cropId || 'wheat';
  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setReferenceCoords(null);

    const directoryEntries = getDirectoryMandis(selectedState, selectedDistrict).map((m) =>
      enrichMarketWithPriceFallback(m, { crop: mapCropId, variety: cropInput?.variety || '' })
    );

    const pickInitialId = (list) => {
      if (pendingMarketKeyRef.current) {
        const matched = list.find(
          (m) => normalizeMandiKey(m.market || m.name) === pendingMarketKeyRef.current
        );
        if (matched) return matched.id;
      }
      return list.find((m) => hasValidCoordinates(m))?.id || list[0]?.id || null;
    };

    if (!backendOnline) {
      setMarkets(directoryEntries);
      setDataSourceMode('directory');
      setSelectedMarketId(pickInitialId(directoryEntries));
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    api
      .getMandiDirectory({
        state: selectedState,
        ...(selectedDistrict ? { district: selectedDistrict } : {}),
        ...(mapCropId ? { crop: mapCropId } : {}),
        includeUnmapped: true,
        includeDemoFallback: true,
      })
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.markets) ? res.markets : [];
        const enrichedRows = rows.map((m) =>
          enrichMarketWithPriceFallback(attachPublishedCoordinates(m), {
            crop: mapCropId,
            variety: cropInput?.variety || '',
          })
        );
        const finalRows = enrichedRows.length > 0 ? enrichedRows : directoryEntries;
        const hasActual = finalRows.some((m) => m.isActualPrice === true && m.isDemoFallback !== true);
        const hasDir = finalRows.some((m) => m.isDirectoryOnly === true);

        setMarkets(finalRows);
        setDataSourceMode(hasActual && !hasDir ? 'live' : hasActual ? 'mixed' : 'directory');
        setSelectedMarketId(pickInitialId(finalRows));
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err?.message || t('mandiMap.errorDesc'));
        setMarkets(directoryEntries);
        setDataSourceMode('directory');
        setSelectedMarketId(pickInitialId(directoryEntries));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [backendOnline, reloadTick, selectedDistrict, selectedState, mapCropId, cropInput?.variety, t]);

  const mappedMarkets = useMemo(
    () => markets.filter((m) => hasValidCoordinates(m)),
    [markets]
  );
  const unmappedMarkets = useMemo(
    () => markets.filter((m) => !hasValidCoordinates(m)),
    [markets]
  );

  const selectedMarket = useMemo(
    () => markets.find((m) => m.id === selectedMarketId) || mappedMarkets[0] || unmappedMarkets[0] || null,
    [markets, selectedMarketId, mappedMarkets, unmappedMarkets]
  );

  const getMarketDistanceTransport = useCallback(
    (market) =>
      resolveDistanceAndTransport({
        market,
        farmerLocation: cropInput?.location || '',
        referenceCoords,
      }),
    [cropInput?.location, referenceCoords]
  );

  const getReliableDistanceValue = useCallback(
    (market) => formatDistanceKm(getMarketDistanceTransport(market).distanceKm),
    [getMarketDistanceTransport]
  );

  const getReliableDistance = useCallback(
    (market) => getReliableDistanceValue(market),
    [getReliableDistanceValue]
  );

  const formatMarketType = useCallback(
    (type) => {
      if (!type) return '';
      const key = `marketTypes.${type}`;
      const val = t(key);
      return val !== key ? val : type;
    },
    [t]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_MAP_VIEW.center,
      zoom: DEFAULT_MAP_VIEW.zoom,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    const layer = new MarkerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: true,
      clusterLabel: (cluster) => t('mandiMap.clusterLabel', { count: cluster.getChildCount() }),
      iconCreateFunction: (cluster) => {
        const children = cluster.getAllChildMarkers();
        const count = children.length;
        const hasLive = children.some((child) => child.options?.isLive === true);
        return L.divIcon({
          className: 'mandi-cluster-icon',
          html: `<span class="mandi-cluster-badge${hasLive ? ' has-live' : ''}">${count}</span>`,
          iconSize: [40, 40],
          iconAnchor: [20, 20],
        });
      },
    }).addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = layer;

    // Ensure proper tile sizing after responsive layout settles
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      markersByIdRef.current.clear();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
    // Intentionally initialize Leaflet map once; clusterLabel reads current translator via closure
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep latest selectedMarketId in ref for icon creation during cluster rebuilds
  useEffect(() => {
    selectedMarketIdRef.current = selectedMarket?.id || null;
  }, [selectedMarket?.id]);

  // Render clustered markers strictly for mandis with verified latitude & longitude
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();

    if (mappedMarkets.length === 0) {
      boundsKeyRef.current = '';
      map.setView(DEFAULT_MAP_VIEW.center, DEFAULT_MAP_VIEW.zoom);
      return;
    }

    const bounds = [];
    const newMarkers = [];
    mappedMarkets.forEach((market) => {
      const coords = getMarketCoordinates(market);
      if (!coords) return;

      const isLive = market.isActualPrice === true && market.isDemoFallback !== true;
      const isSelected = market.id === selectedMarketIdRef.current;
      const marker = L.marker([coords.lat, coords.lng], {
        icon: createMandiIcon(isSelected, isLive),
        isLive,
      });

      const cropName = market.commodityNormalized || market.commodity || '';
      const hasLivePrice = isLive && typeof market.pricePerQuintal === 'number' && market.pricePerQuintal > 0;
      const hasAnyPrice = typeof market.pricePerQuintal === 'number' && market.pricePerQuintal > 0;
      const priceText = hasAnyPrice
        ? `${formatCurrency(market.pricePerQuintal)} ${t('priceFallback.perQuintal')}`
        : '';
      const dt = getMarketDistanceTransport(market);
      const distText = formatDistanceKm(dt.distanceKm);
      const transportText = formatTransportCost(dt.transportCost);
      const dirUrl = getGoogleMapsDirectionsUrl(market, selectedState, selectedDistrict);
      const stateText = market.state || selectedState || t('common.notSpecified');
      const districtText = market.district || selectedDistrict || t('common.notSpecified');
      const statusBadgeHtml = isLive
        ? `<span style="display:inline-block;padding:2px 7px;border-radius:999px;background:#E5F4EC;color:#174D36;font-size:0.7rem;font-weight:700;margin-bottom:4px;">${escapeHtml(t('mandiMap.liveLabel'))}</span>`
        : `<span style="display:inline-block;padding:2px 7px;border-radius:999px;background:#FFF4D8;color:#7D5A0B;font-size:0.7rem;font-weight:700;margin-bottom:4px;" title="${escapeHtml(t('priceFallback.demoTooltip'))}">${escapeHtml(t('priceFallback.demoBadge'))}</span>`;
      const sourceHtml = market.coordinateSourceUrl
        ? `<div style="font-size:0.74rem;color:#6B7B72;margin-top:4px;"><strong>${escapeHtml(t('mandiMap.coordSourceField'))}:</strong> <a href="${escapeHtml(market.coordinateSourceUrl)}" target="_blank" rel="noopener noreferrer" style="color:#174D36;text-decoration:underline;">${escapeHtml(market.coordinateSource || 'Source')}</a></div>`
        : '';

      const popupHtml = `
        <div style="font-family:var(--font-body);min-width:205px;line-height:1.45;">
          ${statusBadgeHtml}
          <div style="font-weight:700;color:#174D36;font-size:0.95rem;margin-bottom:4px;">${escapeHtml(market.name)}</div>
          <div style="font-size:0.8rem;color:#526158;"><strong>${escapeHtml(t('mandiMap.stateField'))}:</strong> ${escapeHtml(stateText)}</div>
          <div style="font-size:0.8rem;color:#526158;"><strong>${escapeHtml(t('mandiMap.districtField'))}:</strong> ${escapeHtml(districtText)}</div>
          ${cropName ? `<div style="font-size:0.8rem;color:#526158;"><strong>${escapeHtml(t('mandiMap.cropField'))}:</strong> ${escapeHtml(cropName)}</div>` : ''}
          ${hasAnyPrice ? `<div style="font-size:0.8rem;color:#26332C;"><strong>${escapeHtml(t('mandiMap.priceField'))}:</strong> ${escapeHtml(priceText)}${hasLivePrice ? '' : ` <span style="color:#7D5A0B;font-size:0.72rem;">(${escapeHtml(t('priceFallback.demoBadge'))})</span>`}</div>` : ''}
          ${distText ? `<div style="font-size:0.8rem;color:#526158;"><strong>${escapeHtml(t('mandiMap.distanceField'))}:</strong> ${escapeHtml(distText)}</div>` : ''}
          ${transportText ? `<div style="font-size:0.8rem;color:#526158;"><strong>${escapeHtml(t('recommendation.transport'))}:</strong> ${escapeHtml(transportText)}</div>` : ''}
          ${sourceHtml}
          <a href="${escapeHtml(dirUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;padding:5px 10px;border-radius:6px;background:#174D36;color:#FFFFFF;font-size:0.78rem;font-weight:600;text-decoration:none;">
            ${escapeHtml(t('mandiMap.getDirections'))}
          </a>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        setSelectedMarketId(market.id);
      });
      markersByIdRef.current.set(market.id, { marker, isLive });
      newMarkers.push(marker);
      bounds.push([coords.lat, coords.lng]);
    });

    layer.addLayers(newMarkers);

    const nextBoundsKey = `${selectedState}||${selectedDistrict}||${mappedMarkets.map((m) => m.id).sort().join(',')}`;
    if (boundsKeyRef.current !== nextBoundsKey) {
      boundsKeyRef.current = nextBoundsKey;
      if (pendingMarketKeyRef.current) {
        const target = mappedMarkets.find(
          (m) => normalizeMandiKey(m.market || m.name) === pendingMarketKeyRef.current
        );
        const targetEntry = target ? markersByIdRef.current.get(target.id) : null;
        if (target && targetEntry?.marker) {
          pendingMarketKeyRef.current = '';
          setSelectedMarketId(target.id);
          if (typeof layer.zoomToShowLayer === 'function') {
            layer.zoomToShowLayer(targetEntry.marker, () => targetEntry.marker.openPopup());
          } else {
            const c = getMarketCoordinates(target);
            if (c) map.setView([c.lat, c.lng], 13);
          }
          return;
        }
      }
      if (bounds.length === 1) {
        map.setView(bounds[0], 11);
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
      }
    }
  }, [activeCrop?.name, getReliableDistance, mappedMarkets, selectedDistrict, selectedState, t]);

  // Update marker selected styling in place without collapsing clusters or resetting map zoom
  useEffect(() => {
    const activeId = selectedMarket?.id;
    markersByIdRef.current.forEach(({ marker, isLive }, id) => {
      marker.setIcon(createMandiIcon(id === activeId, isLive));
    });
  }, [selectedMarket?.id]);

  function handleStateChange(newState) {
    setSelectedState(newState);
    setSelectedDistrict('');
  }

  function handleSelectMarket(market) {
    setSelectedMarketId(market.id);
    const coords = getMarketCoordinates(market);
    if (coords && mapInstanceRef.current) {
      mapInstanceRef.current.setView([coords.lat, coords.lng], 12, { animate: true });
    }
  }

  function handleViewOnMap(market) {
    setSelectedMarketId(market.id);
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    const coords = getMarketCoordinates(market);
    if (!map || !coords) return;

    mapContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const entry = markersByIdRef.current.get(market.id);
    if (entry?.marker && layer && typeof layer.zoomToShowLayer === 'function') {
      layer.zoomToShowLayer(entry.marker, () => {
        entry.marker.openPopup();
      });
    } else {
      map.setView([coords.lat, coords.lng], 13, { animate: true });
    }
  }

  const locationDisplay = selectedDistrict
    ? `${selectedDistrict}, ${selectedState}`
    : selectedState;

  const selectedCoords = selectedMarket ? getMarketCoordinates(selectedMarket) : null;
  const selectedDirectionsUrl = selectedMarket
    ? getGoogleMapsDirectionsUrl(selectedMarket, selectedState, selectedDistrict)
    : null;
  const selectedIsLive =
    Boolean(selectedMarket) &&
    selectedMarket.isActualPrice === true &&
    selectedMarket.isDemoFallback !== true;

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">{t('common.home')}</Link> / <Link to="/compare">{t('nav.compare')}</Link> /{' '}
            <span>{t('mandiMap.breadcrumbCurrent')}</span>
          </div>

          <div className="page-header">
            <div>
              <h1>{t('mandiMap.title')}</h1>
              <p>{t('mandiMap.subtitle')}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <ListenButton id="mandi-map-intro" text={t('mandiMap.speechInstructions')} />
              <Link to="/compare" className="btn btn-outline">
                <Scale size={16} /> {t('mandiMap.compareAction')}
              </Link>
            </div>
          </div>

          {/* State & District Selector (No GPS requested) */}
          <section className="card mb-6" aria-label={t('mandiMap.title')}>
            <div className="form-grid" style={{ alignItems: 'end' }}>
              <div className="form-group">
                <label htmlFor="map-state-select" className="form-label">
                  {t('mandiMap.stateLabel')}
                </label>
                <select
                  id="map-state-select"
                  className="form-control"
                  value={selectedState}
                  onChange={(e) => handleStateChange(e.target.value)}
                >
                  {stateOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="map-district-select" className="form-label">
                  {t('mandiMap.districtLabel')}
                </label>
                <select
                  id="map-district-select"
                  className="form-control"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                >
                  <option value="">{t('mandiMap.selectDistrict')}</option>
                  {districtOptions.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap mt-4 pt-3" style={{ borderTop: '1px solid var(--color-border)' }}>
              <div className="flex items-center gap-2 flex-wrap text-xs text-muted">
                <CheckCircle2 size={14} className="text-emerald" />
                <span>{t('mandiMap.noGpsNote')}</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="badge badge-neutral">
                  <Sprout size={12} /> {activeCrop?.name}
                </span>
                <span className={`badge ${dataSourceMode === 'live' ? 'badge-emerald' : dataSourceMode === 'directory' ? 'badge-neutral' : 'badge-gold'}`}>
                  <Info size={12} />{' '}
                  {dataSourceMode === 'directory'
                    ? t('mandiMap.directoryBadge')
                    : t('mandiMap.sourceLiveBadge')}
                </span>
              </div>
            </div>
          </section>

          {/* Source notice banner */}
          {!isLoading && dataSourceMode !== 'live' && (
            <div className="field-help-box mb-5 flex items-start gap-2" role="note">
              <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span className="text-sm">
                {dataSourceMode === 'directory'
                  ? t('mandiMap.directoryNotice')
                  : t('mandiMap.sourceMixedNotice')}
              </span>
            </div>
          )}

          {loadError && (
            <div className="ai-error-banner mb-5" style={{ marginLeft: 0, marginRight: 0 }} role="alert">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-2">
                  <AlertCircle size={18} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <div className="font-semibold text-sm text-charcoal">{t('mandiMap.errorTitle')}</div>
                    <p className="text-xs text-muted mt-1">{loadError}</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => setReloadTick((n) => n + 1)}
                >
                  <RefreshCw size={14} /> {t('mandiMap.retryBtn')}
                </button>
              </div>
            </div>
          )}

          {/* Main Grid: Map + Selected Mandi Details (stacked on mobile) */}
          <div className="mandi-map-grid mb-6">
            <section className="card mandi-map-card" aria-label={t('mandiMap.mapTitle')}>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                <h2 className="card-title">{t('mandiMap.mapTitle')}</h2>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="badge badge-emerald">
                    {t('mandiMap.verifiedCount', { count: mappedMarkets.length })}
                  </span>
                  <span className="badge badge-neutral">
                    {t('mandiMap.unmappedCount', { count: unmappedMarkets.length })}
                  </span>
                </div>
              </div>

              <div className="mandi-map-legend" role="note" aria-label={t('mandiMap.legendAria')}>
                <span className="mandi-legend-item">
                  <span className="mandi-pin-swatch live" aria-hidden="true" />
                  <span>{t('mandiMap.legendLive')}</span>
                </span>
                <span className="mandi-legend-item">
                  <span className="mandi-pin-swatch directory" aria-hidden="true" />
                  <span>{t('mandiMap.legendDirectory')}</span>
                </span>
                <span className="mandi-legend-item">
                  <span className="mandi-pin-swatch cluster" aria-hidden="true">3</span>
                  <span>{t('mandiMap.legendCluster')}</span>
                </span>
              </div>

              <div className="mandi-map-frame">
                <div
                  ref={mapContainerRef}
                  className="mandi-leaflet-canvas"
                  aria-label={t('mandiMap.mapAria')}
                />
                {!isLoading && mappedMarkets.length === 0 && (
                  <div className="mandi-map-overlay" role="status">
                    <div className="mandi-map-overlay-box">
                      <AlertCircle size={18} className="text-gold" style={{ flexShrink: 0 }} />
                      <div>
                        <div className="font-semibold text-sm text-charcoal">
                          {t('mandiMap.noCoordsOverlayTitle')}
                        </div>
                        <p className="text-xs text-muted mt-1">
                          {t('mandiMap.noCoordsOverlayDesc', { location: locationDisplay })}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                {isLoading && (
                  <div className="mandi-map-overlay" role="status">
                    <div className="mandi-map-overlay-box">
                      <Loader2 size={18} className="spin-icon text-forest" />
                      <span className="text-sm font-semibold text-forest">
                        {t('mandiMap.loadingText', { location: locationDisplay })}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="field-help-box mt-3 text-xs">
                <strong>
                  {mappedMarkets.length === 0 ? t('mandiMap.dataNoteTitle') : t('mandiMap.allDataNoteTitle')}
                </strong>{' '}
                {mappedMarkets.length === 0 ? t('mandiMap.dataNoteBody') : t('mandiMap.allDataNoteBody')}
              </div>
            </section>

            {/* Selected Mandi Details Panel */}
            <aside className="card mandi-details-card" aria-label={t('mandiMap.detailsTitle')}>
              <h2 className="card-title mb-3">{t('mandiMap.detailsTitle')}</h2>

              {!selectedMarket ? (
                <p className="text-sm text-muted">{t('mandiMap.selectPrompt')}</p>
              ) : (
                <div className="flex-col gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <span className={`badge ${selectedIsLive ? 'badge-emerald' : 'badge-neutral'}`}>
                        {selectedIsLive ? t('mandiMap.liveLabel') : t('mandiMap.dirOnlyBadge')}
                      </span>
                      {!selectedCoords && (
                        <span className="badge badge-neutral">
                          {t('mandiMap.locationUnavailableBadge')}
                        </span>
                      )}
                    </div>
                    <h3 style={{ color: 'var(--color-forest)', fontSize: 'var(--text-xl)' }}>
                      {selectedMarket.name}
                    </h3>
                    {selectedMarket.type && (
                      <div className="text-xs text-muted mt-1">
                        {t('mandiMap.typeField')}: {formatMarketType(selectedMarket.type)}
                      </div>
                    )}
                  </div>

                  <div className="divider" style={{ margin: 'var(--space-2) 0' }} />

                  <div className="summary-row">
                    <span className="text-muted">{t('mandiMap.stateField')}</span>
                    <span className="font-semibold text-charcoal">
                      {selectedMarket.state || (selectedIsLive ? selectedState : t('common.notSpecified'))}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="text-muted">{t('mandiMap.districtField')}</span>
                    <span className="font-semibold text-charcoal">
                      {selectedMarket.district || (selectedIsLive && selectedDistrict ? selectedDistrict : t('common.notSpecified'))}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="text-muted">{t('mandiMap.cropField')}</span>
                    <span className="font-semibold text-charcoal">
                      {selectedMarket.commodityNormalized || selectedMarket.commodity || t('common.notSpecified')}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="text-muted">{t('mandiMap.priceField')}</span>
                    <MarketPriceDisplay
                      pricePerQuintal={selectedMarket.pricePerQuintal}
                      isActual={selectedIsLive}
                      isDemo={!selectedIsLive}
                      size="sm"
                    />
                  </div>
                  {typeof selectedMarket.minPrice === 'number' &&
                    typeof selectedMarket.maxPrice === 'number' &&
                    selectedMarket.minPrice > 0 &&
                    selectedMarket.maxPrice > 0 && (
                      <div className="summary-row">
                        <span className="text-muted text-xs">{t('integration.priceRangeLabel')}</span>
                        <span className="text-xs font-semibold text-charcoal tabular-nums">
                          {formatCurrency(selectedMarket.minPrice)} – {formatCurrency(selectedMarket.maxPrice)}
                        </span>
                      </div>
                    )}
                  {selectedIsLive &&
                    typeof selectedMarket.minPrice === 'number' &&
                    typeof selectedMarket.maxPrice === 'number' && (
                      <div className="summary-row">
                        <span className="text-muted">{t('integration.priceRange', { min: formatCurrency(selectedMarket.minPrice), max: formatCurrency(selectedMarket.maxPrice) }).split(':')[0]}</span>
                        <span className="font-semibold text-charcoal tabular-nums">
                          {formatCurrency(selectedMarket.minPrice)} – {formatCurrency(selectedMarket.maxPrice)}
                        </span>
                      </div>
                    )}
                  {typeof selectedMarket.netProceeds === 'number' && (
                    <div className="summary-row">
                      <span className="text-muted">{t('mandiMap.netProceedsField')}</span>
                      <span className="font-bold text-forest tabular-nums">
                        {formatCurrency(selectedMarket.netProceeds)}
                      </span>
                    </div>
                  )}
                  <div className="summary-row">
                    <span className="text-muted">{t('mandiMap.distanceField')}</span>
                    <span className="font-semibold text-charcoal tabular-nums">
                      {getReliableDistance(selectedMarket)}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="text-muted">{t('recommendation.transport')}</span>
                    <span className="font-semibold text-charcoal tabular-nums">
                      {formatTransportCost(getMarketDistanceTransport(selectedMarket).transportCost)}
                    </span>
                  </div>
                  {selectedMarket.priceDateDisplay && (
                    <div className="summary-row">
                      <span className="text-muted">{t('mandiMap.priceDateField')}</span>
                      <span className="font-semibold" style={{ color: selectedMarket.isHistorical ? 'var(--color-gold-dark)' : 'var(--color-charcoal)' }}>
                        {selectedMarket.priceDateDisplay}
                      </span>
                    </div>
                  )}
                  {selectedIsLive && selectedMarket.dataSourceLabel && (
                    <div className="summary-row">
                      <span className="text-muted">{t('mandiMap.dataSourceField')}</span>
                      <span className="font-semibold text-charcoal">{selectedMarket.dataSourceLabel}</span>
                    </div>
                  )}
                  {selectedMarket.coordinateSourceUrl && (
                    <div className="summary-row">
                      <span className="text-muted">{t('mandiMap.coordSourceField')}</span>
                      <a
                        href={selectedMarket.coordinateSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-forest"
                        style={{ textDecoration: 'underline' }}
                      >
                        {selectedMarket.coordinateSource || 'Source'}
                      </a>
                    </div>
                  )}

                  <div className="flex-col gap-2 mt-2">
                    <a
                      href={selectedDirectionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary"
                    >
                      <Navigation size={16} /> {t('mandiMap.getDirections')}
                    </a>
                    {!selectedCoords && (
                      <p className="text-xs text-muted">{t('mandiMap.directionsSearchNote')}</p>
                    )}
                    <Link to="/compare" className="btn btn-outline">
                      <Scale size={16} /> {t('mandiMap.compareAction')}
                    </Link>
                  </div>
                </div>
              )}
            </aside>
          </div>

          {/* Empty state when zero markets returned */}
          {!isLoading && markets.length === 0 && (
            <EmptyState
              title={t('mandiMap.emptyTitle')}
              description={t('mandiMap.emptyDesc')}
              actionLabel={t('mandiMap.emptyAction')}
              actionTo="/compare"
            />
          )}

          {/* Mapped Markets List (shown when real coordinates exist) */}
          {mappedMarkets.length > 0 && (
            <section className="card mb-6">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('mandiMap.mappedSectionTitle')}</h2>
                  <p className="card-subtitle">{t('mandiMap.mappedSectionSubtitle')}</p>
                </div>
                <span className="badge badge-emerald">
                  {t('mandiMap.verifiedCount', { count: mappedMarkets.length })}
                </span>
              </div>
              <div className="mandi-mapped-grid">
                {mappedMarkets.map((m) => {
                  const isActive = m.id === selectedMarket?.id;
                  const isLive = m.isActualPrice === true && m.isDemoFallback !== true;
                  const dirUrl = getGoogleMapsDirectionsUrl(m, selectedState, selectedDistrict);
                  const districtText = m.district || (isLive ? selectedDistrict : '');
                  const stateText = m.state || (isLive ? selectedState : '');
                  const locationText = [districtText, stateText].filter(Boolean).join(', ');
                  const cropName = isLive ? m.commodityNormalized || m.commodity || '' : '';
                  const hasLivePrice =
                    isLive && typeof m.pricePerQuintal === 'number' && m.pricePerQuintal > 0;
                  const hasNetProceeds = isLive && typeof m.netProceeds === 'number';
                  const dt = getMarketDistanceTransport(m);
                  const distText = formatDistanceKm(dt.distanceKm);
                  const transportText = formatTransportCost(dt.transportCost);

                  return (
                    <article
                      key={m.id}
                      className={`mandi-mapped-card ${isLive ? 'is-live' : 'is-directory'}${isActive ? ' selected' : ''}`}
                    >
                      <div className="mandi-mapped-card-header">
                        <div style={{ minWidth: 0, flex: '1 1 160px' }}>
                          <div className="mb-1">
                            <span className={`badge ${isLive ? 'badge-emerald' : 'badge-neutral'}`}>
                              {isLive ? t('mandiMap.liveLabel') : t('mandiMap.dirOnlyBadge')}
                            </span>
                          </div>
                          <h3 className="mandi-mapped-card-title">
                            <MapPin
                              size={15}
                              className={isLive ? 'text-forest' : 'text-emerald'}
                              style={{ flexShrink: 0, marginTop: 2 }}
                            />
                            <span>{m.name}</span>
                          </h3>
                        </div>

                        <div className="mandi-mapped-card-price">
                          <MarketPriceDisplay
                            pricePerQuintal={m.pricePerQuintal}
                            isActual={isLive}
                            isDemo={!isLive}
                            showBadge={!isLive}
                            showTooltip={!isLive}
                            size="sm"
                          />
                        </div>
                      </div>

                      <div className="mandi-mapped-card-meta">
                        {locationText && <div>{locationText}</div>}
                        <div>
                          {[isLive ? cropName : '', distText, transportText]
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                        {hasNetProceeds && (
                          <div>
                            {t('mandiMap.netProceedsField')}:{' '}
                            <strong className="text-forest tabular-nums">
                              {formatCurrency(m.netProceeds)}
                            </strong>
                          </div>
                        )}
                        {isLive && m.priceDateDisplay && (
                          <div>
                            {t('mandiMap.priceDateField')}: {m.priceDateDisplay}
                          </div>
                        )}
                        {m.coordinateSourceUrl && (
                          <div>
                            {t('mandiMap.coordSourceField')}:{' '}
                            <a
                              href={m.coordinateSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mandi-mapped-source-link"
                            >
                              <span>{m.coordinateSource || 'Source'}</span>
                              <ExternalLink size={11} aria-hidden="true" />
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="mandi-mapped-card-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => handleViewOnMap(m)}
                        >
                          <MapPin size={14} /> {t('mandiMap.viewOnMap')}
                        </button>
                        <a
                          href={dirUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-subtle"
                        >
                          <Navigation size={14} /> {t('mandiMap.getDirections')}
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Separate List: Markets Without Verified Coordinates */}
          {unmappedMarkets.length > 0 && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('mandiMap.unmappedSectionTitle')}</h2>
                  <p className="card-subtitle">
                    {t('mandiMap.unmappedSectionSubtitle')}
                  </p>
                </div>
                <span className="badge badge-neutral">
                  {t('mandiMap.unmappedCount', { count: unmappedMarkets.length })}
                </span>
              </div>
              <div className="flex-col gap-3">
                {unmappedMarkets.map((m) => {
                  const isActive = m.id === selectedMarket?.id;
                  const isLive = m.isActualPrice === true && m.isDemoFallback !== true;
                  const dirUrl = getGoogleMapsDirectionsUrl(m, selectedState, selectedDistrict);
                  return (
                    <div
                      key={m.id}
                      className={`mandi-list-item${isActive ? ' selected' : ''}`}
                      onClick={() => handleSelectMarket(m)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectMarket(m);
                        }
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-forest">{m.name}</span>
                          <span className="badge badge-neutral">
                            {t('mandiMap.locationUnavailableBadge')}
                          </span>
                          <span className={`badge ${isLive ? 'badge-emerald' : 'badge-neutral'}`}>
                            {isLive ? t('mandiMap.liveLabel') : t('mandiMap.dirOnlyBadge')}
                          </span>
                        </div>
                        <div className="text-xs text-muted mt-1">
                          {m.district || m.location || t('common.notSpecified')}
                          {m.commodityNormalized || m.commodity
                            ? ` • ${m.commodityNormalized || m.commodity}`
                            : ''}
                          {' • '}
                          {getReliableDistance(m)}
                          {' • '}
                          {formatTransportCost(getMarketDistanceTransport(m).transportCost)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="text-right">
                          <MarketPriceDisplay
                            pricePerQuintal={m.pricePerQuintal}
                            isActual={isLive}
                            isDemo={!isLive}
                            size="sm"
                          />
                        </div>
                        <a
                          href={dirUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-subtle btn-sm"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Navigation size={14} /> {t('mandiMap.getDirections')}
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
