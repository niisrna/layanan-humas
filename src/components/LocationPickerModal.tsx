import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { ComplaintCoordinates } from '../types/complaint';

const DEFAULT_CENTER: ComplaintCoordinates = {
  lat: -6.175392,
  lng: 106.827153,
};

export async function reverseGeocodeNominatim(
  lat: number,
  lng: number
): Promise<string> {
  const coordFallback = `Titik koordinat (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&accept-language=id`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      return coordFallback;
    }
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        pedestrian?: string;
        suburb?: string;
        village?: string;
        neighbourhood?: string;
        city_district?: string;
        city?: string;
        town?: string;
        county?: string;
      };
    };

    const addr = data.address;
    if (addr) {
      const road = addr.road || addr.pedestrian;
      const area =
        addr.village ||
        addr.suburb ||
        addr.neighbourhood ||
        addr.city_district;
      const city = addr.city || addr.town || addr.county;
      const parts = [road, area, city].filter(Boolean);
      if (parts.length >= 2) {
        return parts.join(', ');
      }
    }

    if (data.display_name) {
      return data.display_name.split(',').slice(0, 3).join(',').trim();
    }

    return coordFallback;
  } catch {
    return coordFallback;
  }
}

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;transform:translate(-50%,-100%);">
      <svg width="32" height="36" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 0C5.373 0 0 5.373 0 12C0 19.5 12 28 12 28C12 28 24 19.5 24 12C24 5.373 18.627 0 12 0Z" fill="#1D4ED8"/>
        <circle cx="12" cy="11.5" r="4.5" fill="white"/>
      </svg>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

interface LocationPickerModalProps {
  isOpen: boolean;
  initialCoordinates?: ComplaintCoordinates;
  onClose: () => void;
  onConfirm: (address: string, coords: ComplaintCoordinates) => void;
}

export function LocationPickerModal({
  isOpen,
  initialCoordinates,
  onClose,
  onConfirm,
}: LocationPickerModalProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [selectedCoords, setSelectedCoords] = useState<ComplaintCoordinates>(
    initialCoordinates ?? DEFAULT_CENTER
  );
  const [resolvedAddress, setResolvedAddress] = useState<string>(
    'Sentuh peta atau geser pin biru ke lokasi kejadian.'
  );
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const updatePoint = async (lat: number, lng: number) => {
    const next = { lat, lng };
    setSelectedCoords(next);
    setIsGeocoding(true);
    const addr = await reverseGeocodeNominatim(lat, lng);
    setResolvedAddress(addr);
    setIsGeocoding(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    const startCoords = initialCoordinates ?? DEFAULT_CENTER;
    setSelectedCoords(startCoords);
    setSearchError(null);

    const map = L.map(mapContainerRef.current, {
      center: [startCoords.lat, startCoords.lng],
      zoom: initialCoordinates ? 16 : 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([startCoords.lat, startCoords.lng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      void updatePoint(pos.lat, pos.lng);
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      marker.setLatLng(ev.latlng);
      void updatePoint(ev.latlng.lat, ev.latlng.lng);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    void updatePoint(startCoords.lat, startCoords.lng);

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, [isOpen]);

  const handleSearchPlace = async () => {
    const query = searchTerm.trim();
    if (!query) return;
    setSearchLoading(true);
    setSearchError(null);

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        query
      )}&limit=1&accept-language=id`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Gagal mencari lokasi');
      }
      const results = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name?: string;
      }>;
      if (!results || results.length === 0) {
        setSearchError(
          'Tempat tidak ditemukan. Coba tulis nama jalan atau kecamatan.'
        );
        setSearchLoading(false);
        return;
      }

      const lat = Number.parseFloat(results[0].lat);
      const lng = Number.parseFloat(results[0].lon);

      if (mapInstanceRef.current && markerRef.current) {
        mapInstanceRef.current.setView([lat, lng], 16, { animate: true });
        markerRef.current.setLatLng([lat, lng]);
      }
      await updatePoint(lat, lng);
    } catch {
      setSearchError(
        'Pencarian peta sedang tidak tersedia. Sentuh peta langsung untuk menaruh pin.'
      );
    } finally {
      setSearchLoading(false);
    }
  };

  const handleCenterOnGps = () => {
    if (!('geolocation' in navigator)) {
      setSearchError('Perangkat Anda tidak mendukung lokasi otomatis.');
      return;
    }
    setSearchError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (mapInstanceRef.current && markerRef.current) {
          mapInstanceRef.current.setView([lat, lng], 17, { animate: true });
          markerRef.current.setLatLng([lat, lng]);
        }
        void updatePoint(lat, lng);
      },
      () => {
        setSearchError(
          'Izin lokasi belum aktif. Sentuh peta langsung atau cari nama daerah.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="map-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/55 dark:bg-slate-950/75 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
          <div>
            <h3
              id="map-modal-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              Pilih Lokasi Kejadian di Peta
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Sentuh area pada peta atau geser pin biru ke titik kejadian yang tepat.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup peta"
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & GPS Toolbar */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSearchPlace();
                  }
                }}
                placeholder="Cari jalan atau area..."
                aria-label="Cari tempat di peta"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSearchPlace()}
                disabled={searchLoading}
                className="px-3.5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                {searchLoading ? 'Mencari...' : 'Cari di Peta'}
              </button>
              <button
                type="button"
                onClick={handleCenterOnGps}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Crosshair className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                <span>Lokasi Saya</span>
              </button>
            </div>
          </div>
          {searchError && (
            <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{searchError}</p>
          )}
        </div>

        {/* Leaflet Map Container */}
        <div className="relative w-full h-72 sm:h-80 bg-slate-100 dark:bg-slate-800">
          <div ref={mapContainerRef} className="w-full h-full z-0" />
        </div>

        {/* Selected Location Preview + Actions */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-start gap-2.5">
            <MapPin
              className="w-4 h-4 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Alamat / Titik Terpilih
              </div>
              <div className="text-base font-medium text-slate-900 dark:text-slate-100 mt-0.5 flex items-center gap-2">
                {isGeocoding ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-slate-600 dark:text-slate-300">
                      Membaca nama jalan dari peta...
                    </span>
                  </>
                ) : (
                  <span>{resolvedAddress}</span>
                )}
              </div>
              <div className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                Koordinat: {selectedCoords.lat.toFixed(5)},{' '}
                {selectedCoords.lng.toFixed(5)}
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm(resolvedAddress, selectedCoords);
                onClose();
              }}
              disabled={isGeocoding}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors duration-200"
            >
              Pakai lokasi ini
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
