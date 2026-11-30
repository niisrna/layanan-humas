import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, MapPin } from 'lucide-react';
import { ComplaintCoordinates } from '../types/complaint';

interface ComplaintLocationPreviewProps {
  location: string;
  nearestLandmark?: string;
  coordinates?: ComplaintCoordinates;
}

function createStaticPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;transform:translate(-50%,-100%);">
      <svg width="28" height="32" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 0C5.373 0 0 5.373 0 12C0 19.5 12 28 12 28C12 28 24 19.5 24 12C24 5.373 18.627 0 12 0Z" fill="#2563EB"/>
        <circle cx="12" cy="11.5" r="4.5" fill="white"/>
      </svg>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function ComplaintLocationPreview({
  location,
  nearestLandmark,
  coordinates,
}: ComplaintLocationPreviewProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!coordinates || !mapRef.current) return;

    const map = L.map(mapRef.current, {
      center: [coordinates.lat, coordinates.lng],
      zoom: 16,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    L.marker([coordinates.lat, coordinates.lng], {
      icon: createStaticPinIcon(),
      interactive: false,
    }).addTo(map);

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
    };
  }, [coordinates?.lat, coordinates?.lng]);

  const googleMapsUrl = coordinates
    ? `https://www.google.com/maps?q=${encodeURIComponent(
        `${coordinates.lat},${coordinates.lng}`
      )}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        location
      )}`;

  return (
    <section
      aria-label="Peta lokasi kejadian"
      className="bg-slate-50 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
            <MapPin className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <span>Lokasi Kejadian</span>
          </div>
          <p className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100">{location}</p>
          {nearestLandmark && (
            <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
              Patokan terdekat: <span className="font-medium text-slate-900 dark:text-slate-100">{nearestLandmark}</span>
            </p>
          )}
          {coordinates && (
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300 tabular-nums">
              Titik peta: {coordinates.lat.toFixed(5)}, {coordinates.lng.toFixed(5)}
            </p>
          )}
        </div>

        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/70 hover:bg-blue-100 dark:hover:bg-blue-900/70 border border-blue-300 dark:border-blue-700 rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0"
        >
          <span>Buka di Google Maps</span>
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
        </a>
      </div>

      {coordinates && (
        <div className="w-full h-44 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
          <div ref={mapRef} className="w-full h-full z-0" />
        </div>
      )}
    </section>
  );
}
