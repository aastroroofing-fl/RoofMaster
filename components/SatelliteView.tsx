/// <reference types="google.maps" />

import React, { useEffect, useRef, useState } from 'react';
import { Search, Camera, Loader2, ArrowLeft, RefreshCw, MapPin, Move, MousePointer2, Check, X, Maximize2, RotateCw } from 'lucide-react';

interface SatelliteViewProps {
  onCapture: (imageSrc: string, scale?: number) => void;
  onBack: () => void;
  initialAddress: string;
}

const SatelliteView: React.FC<SatelliteViewProps> = ({ onCapture, onBack, initialAddress }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<any>(null);

  const [searchQuery, setSearchQuery] = useState(initialAddress);
  const [isSearching, setIsSearching] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  
  // Interaction Mode: 'PAN' (Move Map) or 'MARKER' (Place/Move Marker)
  const [interactionMode, setInteractionMode] = useState<'PAN' | 'MARKER'>('PAN');

  // Map rotation (heading) state
  const [rotation, setRotation] = useState<number>(0);

  // Preview State (for Review Step)
  const [previewData, setPreviewData] = useState<{ image: string, scale: number } | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapRef.current) return;

    // Initialize Google Map
    const map = new google.maps.Map(mapContainerRef.current, {
      center: { lat: 37.7749, lng: -122.4194 },
      zoom: 19,
      mapTypeId: 'satellite',
      disableDefaultUI: true,
      zoomControl: false,
      tilt: 0, // Ensure top-down view
      heading: 0,
      gestureHandling: 'greedy'
    });

    map.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (interactionMode === 'MARKER' && e.latLng) {
            placeMarker(e.latLng);
        }
    });

    mapRef.current = map;

    if (initialAddress) {
      handleSearch(initialAddress);
    }

    return () => {
      // Google Maps doesn't have a simple .remove(), but we can clear listeners
      google.maps.event.clearInstanceListeners(map);
    };
  }, []);

  // Update cursor based on mode
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setOptions({
        draggableCursor: interactionMode === 'PAN' ? 'grab' : 'crosshair',
        draggingCursor: interactionMode === 'PAN' ? 'grabbing' : 'crosshair'
      });
    }
  }, [interactionMode]);

  const placeMarker = (latLng: google.maps.LatLng) => {
      if (!mapRef.current) return;

      // Remove existing marker
      if (markerRef.current) {
        if (markerRef.current.setMap) markerRef.current.setMap(null);
        else markerRef.current.map = null;
      }

      // Try AdvancedMarkerElement first, fallback to legacy Marker
      try {
        if (google.maps.marker?.AdvancedMarkerElement) {
          const el = document.createElement('div');
          el.style.cssText = 'width:20px;height:20px;border-radius:50%;background:rgba(251,191,36,0.4);border:2px solid #fbbf24;';
          markerRef.current = new google.maps.marker.AdvancedMarkerElement({
            position: latLng,
            map: mapRef.current,
            content: el,
          });
          return;
        }
      } catch (_) { /* fallback below */ }

      markerRef.current = new google.maps.Marker({
        position: latLng,
        map: mapRef.current,
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: '#fbbf24',
            fillOpacity: 0.4,
            strokeWeight: 2,
            strokeColor: '#fbbf24',
        }
      });
  };

  const handleSearch = async (query: string) => {
    if (!query || !window.google) return;
    setIsSearching(true);
    try {
      const geocoder = new google.maps.Geocoder();
      geocoder.geocode({ address: query }, (results, status) => {
        if (status === 'OK' && results && results[0]) {
          const location = results[0].geometry.location;
          if (mapRef.current) {
            mapRef.current.setCenter(location);
            mapRef.current.setZoom(20);
            placeMarker(location);
            setInteractionMode('PAN');
          }
        } else {
          console.warn("Address not found", status);
        }
        setIsSearching(false);
      });
    } catch (e) {
      console.error("Search failed", e);
      setIsSearching(false);
    }
  };

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(searchQuery);
  };

  const handleCapture = async () => {
    if (!mapRef.current) return;
    setIsCapturing(true);
    
    try {
      const map = mapRef.current;
      const center = map.getCenter();
      const zoom = map.getZoom() || 20;
      
      if (!center) throw new Error("Map center not found");

      // Construct Google Static Maps URL
      // We use a high scale (2) for retina-quality images
      const apiKey = 'AIzaSyCZrmjD7tlmpxip4aW7N9_GAx_HBrCJmaQ';
      const lat = center.lat();
      const lng = center.lng();
      const size = "640x640"; // Max size for free tier is 640x640, but scale=2 makes it 1280x1280
      const staticMapUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lng}&zoom=${zoom}&size=${size}&maptype=satellite&scale=2&key=${apiKey}${rotation !== 0 ? `&heading=${rotation}` : ''}` as string;

      // Fetch the image and convert to data URL to avoid CORS issues later
      const response = await fetch(staticMapUrl);
      const blob = await response.blob();
      const reader = new FileReader();
      
      const enhancedDataUrl = await new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });

      // Calculate Scale (Pixels per Foot)
      // Meters per pixel = 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, zoom)
      // At scale=2, we have twice as many pixels
      const metersPerPixelBase = 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, zoom);
      const feetPerPixelBase = metersPerPixelBase * 3.28084;
      const pixelsPerFootBase = 1 / feetPerPixelBase;
      
      // Since we used scale=2, the actual image is 1280x1280
      const finalScale = pixelsPerFootBase * 2;
      
      setPreviewData({ image: enhancedDataUrl, scale: finalScale });

    } catch (err) {
      console.error("Capture failed", err);
      alert("Failed to capture map. Please try again.");
    } finally {
      setIsCapturing(false);
    }
  };

  const handleReload = () => {
      if (mapRef.current && searchQuery) {
          handleSearch(searchQuery);
      }
  };

  return (
    <div className="relative w-full h-full bg-slate-900 flex flex-col min-h-screen">
      
      {/* PREVIEW OVERLAY */}
      {previewData && (
        <div className="absolute inset-0 z-[2000] bg-slate-950 flex flex-col animate-in fade-in duration-300">
           <div className="bg-slate-900 border-b border-slate-700 p-4 flex items-center justify-between shadow-md">
             <div>
               <h2 className="text-xl font-bold text-white">Review Capture</h2>
               <p className="text-slate-400 text-sm">Is this image good to measure?</p>
             </div>
             <div className="flex gap-3">
               <button 
                  onClick={() => setPreviewData(null)}
                  className="flex items-center px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-600 transition-colors"
               >
                 <Maximize2 size={18} className="mr-2" />
                 Adjust / Zoom Out
               </button>
               <button 
                  onClick={() => onCapture(previewData.image, previewData.scale)}
                  className="flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-lg transition-colors"
               >
                 <Check size={18} className="mr-2" />
                 Use This Image
               </button>
             </div>
           </div>

           <div className="flex-1 p-6 flex items-center justify-center overflow-hidden bg-slate-950">
             <div className="relative max-w-full max-h-full border-2 border-slate-700 rounded-lg shadow-2xl bg-black">
                <img src={previewData.image} alt="Preview" className="max-w-full max-h-[calc(100vh-10rem)] object-contain" />
                <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur text-white px-4 py-2 rounded-full text-sm border border-white/20">
                   Preview Mode
                </div>
             </div>
           </div>
        </div>
      )}

      {/* MAP INTERFACE */}
      <div className="absolute top-0 left-0 right-0 z-[1000] p-4 flex flex-col md:flex-row gap-4 pointer-events-none justify-between items-start ui-ignore-capture">
        
        {/* Left Controls */}
        <div className="pointer-events-auto flex flex-col gap-3 w-full md:w-auto">
            <button 
                onClick={onBack} 
                className="flex items-center self-start bg-slate-800/90 backdrop-blur hover:bg-slate-700 text-white px-4 py-2 rounded-lg shadow-lg border border-slate-600 transition-all font-medium text-sm group"
            >
                <ArrowLeft size={18} className="mr-2 group-hover:-translate-x-1 transition-transform" />
                Back
            </button>

            <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 bg-slate-800/90 backdrop-blur rounded-lg p-2 shadow-xl border border-slate-600">
                    <form onSubmit={handleManualSearch} className="flex items-center relative">
                        <input 
                        type="text" 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search address..."
                        className="bg-slate-700/50 border border-slate-600 rounded-md py-1.5 pl-3 pr-10 text-sm text-white focus:outline-none focus:border-blue-500 w-56 md:w-72 placeholder:text-slate-500"
                        />
                        <button type="submit" className="absolute right-1 p-1 hover:bg-slate-600 rounded text-slate-400">
                        {isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                        </button>
                    </form>
                    <button 
                        onClick={handleReload}
                        className="p-2 hover:bg-slate-600 rounded text-slate-400" 
                        title="Refresh Map"
                    >
                        <RefreshCw size={16} />
                    </button>
                </div>

                {/* Interaction Mode Toggle */}
                <div className="flex bg-slate-800/90 backdrop-blur rounded-lg p-1 shadow-xl border border-slate-600 self-start">
                    <button 
                        onClick={() => setInteractionMode('PAN')}
                        className={`flex items-center px-3 py-1.5 rounded text-xs font-semibold transition-all ${interactionMode === 'PAN' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
                        title="Pan Mode: Drag to move map"
                    >
                        <Move size={14} className="mr-1.5" />
                        Move Map
                    </button>
                    <button 
                        onClick={() => setInteractionMode('MARKER')}
                        className={`flex items-center px-3 py-1.5 rounded text-xs font-semibold transition-all ${interactionMode === 'MARKER' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
                        title="Marker Mode: Click to place target"
                    >
                        <MousePointer2 size={14} className="mr-1.5" />
                        Set Target
                    </button>
                </div>

                {/* Rotation Slider */}
                <div className="bg-slate-800/90 backdrop-blur rounded-lg p-3 shadow-xl border border-slate-600 self-start w-full">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                            <RotateCw size={12} className="text-slate-400" />
                            Rotate Map
                        </span>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-blue-300 tabular-nums w-10 text-right">{rotation} </span>
                            <button
                                onClick={() => setRotation(0)}
                                className="text-[10px] text-slate-500 hover:text-white px-1.5 py-0.5 rounded border border-slate-700 hover:border-slate-500 transition-colors"
                                title="Reset rotation"
                            >
                                Reset
                            </button>
                        </div>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="359"
                        step="1"
                        value={rotation}
                        onChange={e => setRotation(Number(e.target.value))}
                        className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer accent-blue-500"
                        style={{ accentColor: '#3b82f6' }}
                    />
                    <div className="flex justify-between text-[9px] text-slate-600 mt-1">
                        <span>0 </span>
                        <span>90 </span>
                        <span>180 </span>
                        <span>270 </span>
                        <span>359 </span>
                    </div>
                </div>
            </div>
        </div>

        {/* Right Controls */}
        <div className="pointer-events-auto mt-2 md:mt-0">
          <button 
            onClick={handleCapture}
            disabled={isCapturing}
            className="flex items-center bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl shadow-xl font-bold transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isCapturing ? (
              <>
                <Loader2 size={20} className="animate-spin mr-2" />
                Capturing...
              </>
            ) : (
              <>
                <Camera size={20} className="mr-2" />
                Capture Satellite Image
              </>
            )}
          </button>
        </div>
      </div>

      {/* Map wrapper -- clips rotated corners */}
      <div className="absolute inset-0 overflow-hidden z-0">
        <div
          ref={mapContainerRef}
          style={{
            width: '100%',
            height: '100%',
            transform: `rotate(${rotation}deg) scale(${rotation % 90 === 0 ? 1 : 1.42})`,
            transformOrigin: 'center center',
            transition: 'transform 0.05s linear',
          }}
        />
      </div>
      
      {/* Target Crosshair Center (Visual Guide) */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-[400] opacity-50 ui-ignore-capture">
        <div className="w-8 h-8 border-2 border-white/50 rounded-full flex items-center justify-center">
             <div className="w-1 h-1 bg-white rounded-full"></div>
        </div>
      </div>
    </div>
  );
};

export default SatelliteView;