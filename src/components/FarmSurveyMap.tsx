import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Check,
  Layers,
  LocateFixed,
  MapPin,
  RotateCcw,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { FarmSurvey, SurveyPoint } from '../types';

interface FarmSurveyMapProps {
  defaultCenter: SurveyPoint;
  savedSurveys: FarmSurvey[];
  onSaveSurvey: (payload: {
    plotName: string;
    soilType: string;
    irrigationType: string;
    areaAcres: number;
    areaHectares: number;
    perimeterMeters: number;
    center: SurveyPoint;
    polygon: SurveyPoint[];
    notes: string;
  }) => Promise<void>;
  onDeleteSurvey: (id: string) => Promise<void>;
}

const EARTH_RADIUS_M = 6378137;

function toRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function computePolygonMetrics(points: SurveyPoint[]) {
  if (points.length === 0) {
    return { areaAcres: 0, areaHectares: 0, perimeterMeters: 0, center: null as SurveyPoint | null };
  }
  const avgLat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const avgLng = points.reduce((s, p) => s + p.lng, 0) / points.length;
  const center = { lat: Number(avgLat.toFixed(6)), lng: Number(avgLng.toFixed(6)) };

  let perimeter = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (points.length < 2 || (points.length === 2 && i === 1)) continue;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sinDLat = Math.sin(dLat / 2);
    const sinDLng = Math.sin(dLng / 2);
    const h =
      sinDLat * sinDLat +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
    perimeter += 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  let areaSqMeters = 0;
  if (points.length >= 3) {
    let total = 0;
    for (let i = 0; i < points.length; i++) {
      const p1 = points[i];
      const p2 = points[(i + 1) % points.length];
      total +=
        toRad(p2.lng - p1.lng) *
        (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
    }
    areaSqMeters = Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  }

  const areaAcres = Number((areaSqMeters / 4046.8564224).toFixed(2));
  const areaHectares = Number((areaSqMeters / 10000).toFixed(2));

  return {
    areaAcres,
    areaHectares,
    perimeterMeters: Math.round(perimeter),
    center,
  };
}

export function FarmSurveyMap({
  defaultCenter,
  savedSurveys,
  onSaveSurvey,
  onDeleteSurvey,
}: FarmSurveyMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const drawLayerRef = useRef<L.LayerGroup | null>(null);
  const savedLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [mapStyle, setMapStyle] = useState<'satellite' | 'street'>('satellite');
  const [points, setPoints] = useState<SurveyPoint[]>([]);
  const [currentGps, setCurrentGps] = useState<SurveyPoint>(defaultCenter);
  const [gpsStatus, setGpsStatus] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const [plotName, setPlotName] = useState('');
  const [soilType, setSoilType] = useState('Lateritic Forest Loam');
  const [irrigationType, setIrrigationType] = useState('Sprinkler & Rainfed');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const googleKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const metrics = useMemo(() => computePolygonMetrics(points), [points]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [defaultCenter.lat, defaultCenter.lng],
      zoom: 16,
      zoomControl: true,
    });

    const satLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Satellite Imagery © Esri',
        maxZoom: 20,
      }
    );
    satLayer.addTo(map);
    tileLayerRef.current = satLayer;

    const savedLayer = L.layerGroup().addTo(map);
    const drawLayer = L.layerGroup().addTo(map);
    savedLayerRef.current = savedLayer;
    drawLayerRef.current = drawLayer;

    map.on('click', (e: L.LeafletMouseEvent) => {
      const pt = {
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      };
      setPoints((prev) => [...prev, pt]);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [defaultCenter.lat, defaultCenter.lng]);

  // Switch tile layer between Satellite and Street
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const nextLayer =
      mapStyle === 'satellite'
        ? L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            { attribution: 'Satellite Imagery © Esri', maxZoom: 20 }
          )
        : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19,
          });
    nextLayer.addTo(map);
    nextLayer.bringToBack();
    tileLayerRef.current = nextLayer;
  }, [mapStyle]);

  // Render saved surveys
  useEffect(() => {
    const layer = savedLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const s of savedSurveys) {
      if (s.polygon && s.polygon.length >= 3) {
        const poly = L.polygon(
          s.polygon.map((p) => [p.lat, p.lng] as [number, number]),
          {
            color: '#10b981',
            weight: 2.5,
            fillColor: '#10b981',
            fillOpacity: 0.22,
          }
        );
        poly.bindPopup(
          `<strong>${s.plotName}</strong><br/>${s.areaAcres} Acres (${s.areaHectares} Ha)<br/>${s.soilType}`
        );
        poly.addTo(layer);
      } else {
        const pin = L.circleMarker([s.center.lat, s.center.lng], {
          radius: 7,
          color: '#065f46',
          fillColor: '#10b981',
          fillOpacity: 0.8,
        });
        pin.bindPopup(`<strong>${s.plotName}</strong><br/>${s.areaAcres} Acres`);
        pin.addTo(layer);
      }
    }
  }, [savedSurveys]);

  // Render active drawing points & polygon
  useEffect(() => {
    const layer = drawLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    points.forEach((pt, idx) => {
      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: '#f59e0b',
        fillOpacity: 1,
      });
      marker.bindTooltip(`Corner ${idx + 1}`, { direction: 'top' });
      marker.addTo(layer);
    });

    if (points.length === 2) {
      L.polyline(
        points.map((p) => [p.lat, p.lng] as [number, number]),
        { color: '#f59e0b', weight: 2.5, dashArray: '6 4' }
      ).addTo(layer);
    } else if (points.length >= 3) {
      L.polygon(
        points.map((p) => [p.lat, p.lng] as [number, number]),
        {
          color: '#f59e0b',
          weight: 2.5,
          fillColor: '#fbbf24',
          fillOpacity: 0.28,
        }
      ).addTo(layer);
    }
  }, [points]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }
    setGpsStatus('Fetching GPS...');
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCurrentGps(pt);
        setGpsStatus(`GPS Locked (${pt.lat}, ${pt.lng})`);
        if (mapRef.current) {
          mapRef.current.flyTo([pt.lat, pt.lng], 17, { duration: 1.2 });
          if (drawLayerRef.current) {
            L.circleMarker([pt.lat, pt.lng], {
              radius: 8,
              color: '#ffffff',
              weight: 2,
              fillColor: '#2563eb',
              fillOpacity: 0.9,
            })
              .bindPopup('Your Current Location')
              .addTo(drawLayerRef.current);
          }
        }
      },
      (err) => {
        setGpsStatus('');
        setError(`GPS access denied or unavailable (${err.message}). Click on the map manually to trace your plot.`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const createQuickPlotAtGps = () => {
    const center = mapRef.current ? mapRef.current.getCenter() : currentGps;
    const lat = center.lat;
    const lng = center.lng;
    const d = 0.00045; // ~2 acres rectangle around map center
    setPoints([
      { lat: Number((lat + d).toFixed(6)), lng: Number((lng - d).toFixed(6)) },
      { lat: Number((lat + d).toFixed(6)), lng: Number((lng + d).toFixed(6)) },
      { lat: Number((lat - d).toFixed(6)), lng: Number((lng + d).toFixed(6)) },
      { lat: Number((lat - d).toFixed(6)), lng: Number((lng - d).toFixed(6)) },
    ]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!plotName.trim()) {
      setError('Please enter a name for this surveyed plot.');
      return;
    }
    if (points.length < 3) {
      setError('Click at least 3 boundary corners on the map (or click "Auto-Mark Plot Here") to calculate acreage.');
      return;
    }
    setSaving(true);
    try {
      await onSaveSurvey({
        plotName: plotName.trim(),
        soilType,
        irrigationType,
        areaAcres: metrics.areaAcres,
        areaHectares: metrics.areaHectares,
        perimeterMeters: metrics.perimeterMeters,
        center: metrics.center || currentGps,
        polygon: points,
        notes,
      });
      setPlotName('');
      setNotes('');
      setPoints([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save survey');
    } finally {
      setSaving(false);
    }
  };

  const googleMapsExternalUrl = `https://www.google.com/maps/@?api=1&map_action=map&center=${currentGps.lat},${currentGps.lng}&zoom=17&basemap=satellite`;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Map Canvas Column */}
      <div className="space-y-3 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLocateMe}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>Access Current Location (GPS)</span>
            </button>
            <button
              type="button"
              onClick={createQuickPlotAtGps}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Auto-Mark Plot Here</span>
            </button>
            <button
              type="button"
              onClick={() => setPoints((prev) => prev.slice(0, -1))}
              disabled={points.length === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={() => setPoints([])}
              disabled={points.length === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMapStyle((s) => (s === 'satellite' ? 'street' : 'satellite'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <Layers className="h-3.5 w-3.5 text-emerald-700" />
              <span>{mapStyle === 'satellite' ? 'Satellite View' : 'Street View'}</span>
            </button>
            <a
              href={googleMapsExternalUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
            >
              Open in Google Maps ↗
            </a>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-stone-200 shadow-sm">
          <div ref={mapContainerRef} className="h-[430px] w-full" />
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-xl bg-stone-900/80 px-3 py-2 text-[11px] text-white backdrop-blur-sm">
            Click corners on the satellite map to trace your farm boundary ({points.length} points marked).
            {gpsStatus && <span className="ml-2 text-emerald-300">• {gpsStatus}</span>}
            {googleKey && <span className="ml-2 text-amber-300">• Google Maps Key Active</span>}
          </div>
        </div>

        {/* Saved Surveys List */}
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <h3 className="font-display text-sm font-bold text-stone-900">
            Saved Farm Land Surveys ({savedSurveys.length})
          </h3>
          {savedSurveys.length === 0 ? (
            <p className="mt-2 text-xs text-stone-500">
              No farm plots surveyed yet. Click on the map above to mark your first field boundary.
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {savedSurveys.map((s) => (
                <div
                  key={s.id}
                  onClick={() => mapRef.current?.flyTo([s.center.lat, s.center.lng], 17)}
                  className="cursor-pointer rounded-xl border border-stone-200 bg-stone-50/70 p-3 transition hover:border-emerald-400 hover:bg-emerald-50/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-stone-900">{s.plotName}</div>
                      <div className="mt-0.5 text-xs font-semibold text-emerald-800">
                        {s.areaAcres} Acres ({s.areaHectares} Ha) • {s.perimeterMeters} m perimeter
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSurvey(s.id);
                      }}
                      className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      title="Delete Survey"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-1.5 text-[11px] text-stone-600">
                    {s.soilType} • {s.irrigationType}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-stone-500">
                    GPS: {s.center.lat}, {s.center.lng}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Survey Details Form Column */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-4">
        <h3 className="font-display text-base font-bold text-stone-900">Save Land Survey</h3>
        <p className="mt-1 text-xs text-stone-500">
          Mark 3+ boundary corners on the map to measure acreage automatically.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-emerald-50 p-3 text-center">
          <div>
            <div className="text-[10px] font-semibold uppercase text-emerald-700">Acres</div>
            <div className="tabular-nums text-lg font-bold text-emerald-950">
              {metrics.areaAcres}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase text-emerald-700">Hectares</div>
            <div className="tabular-nums text-lg font-bold text-emerald-950">
              {metrics.areaHectares}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase text-emerald-700">Perimeter</div>
            <div className="tabular-nums text-lg font-bold text-emerald-950">
              {metrics.perimeterMeters}m
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Plot / Estate Name *
            </label>
            <input
              type="text"
              required
              value={plotName}
              onChange={(e) => setPlotName(e.target.value)}
              placeholder="e.g. Riverside Coffee Block B"
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">Soil Type</label>
            <select
              value={soilType}
              onChange={(e) => setSoilType(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
            >
              <option>Lateritic Forest Loam</option>
              <option>Red Sandy Loam</option>
              <option>Alluvial Clay Loam</option>
              <option>Black Cotton Soil</option>
              <option>Coastal Sandy Soil</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Irrigation / Water Source
            </label>
            <select
              value={irrigationType}
              onChange={(e) => setIrrigationType(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
            >
              <option>Sprinkler &amp; Rainfed</option>
              <option>Drip Irrigation</option>
              <option>Canal / River Lift</option>
              <option>Borewell + Pond</option>
              <option>Purely Rainfed</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Survey &amp; Crop Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Slope, shade trees, intercrop spacing..."
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 py-2.5 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            <span>{saving ? 'Saving Survey...' : 'Save Farm Survey'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
