import React, { useState, useRef, MouseEvent, useEffect, WheelEvent } from 'react';
import { Point, RoofFacet, RoofEdge, FacetType, EdgeType, FeatureType, RoofFeature } from '../types';
import { calculateDistance, getEdgeColor, getFacetColor, isPointInPolygon, getPitchMultiplier, calculatePathLength, getPolylineMidpoint, isPointNearPolyline, calculatePolygonAreaPixels, getFeatureColor } from '../utils';
import { Ruler, Check, Trash2, RotateCcw, MousePointer2, AlertCircle, ArrowLeft, Layers, PenTool, Hash, Settings2, Edit3, Scale, ZoomIn, ZoomOut, Maximize, Undo2, Redo2, CircleDot, Droplets } from 'lucide-react';

interface RoofCanvasProps {
  imageSrc: string;
  onComplete: (facets: RoofFacet[], edges: RoofEdge[], features: RoofFeature[], scale: number, dimensions: {width: number, height: number}) => void;
  isAnalyzing: boolean;
  onBack: () => void;
  initialScale?: number;
  initialFacets?: RoofFacet[];
  initialEdges?: RoofEdge[];
  initialFeatures?: RoofFeature[];
}

enum ToolMode {
  CALIBRATE = 'CALIBRATE',
  SELECT = 'SELECT',
  DRAW_FACET = 'DRAW_FACET',
  DRAW_EDGE = 'DRAW_EDGE',
  DRAW_FEATURE = 'DRAW_FEATURE',
  PAN = 'PAN',
}

// History Snapshot Type
interface HistoryState {
    facets: RoofFacet[];
    edges: RoofEdge[];
    features: RoofFeature[];
}

const RoofCanvas: React.FC<RoofCanvasProps> = ({ 
    imageSrc, 
    onComplete, 
    isAnalyzing, 
    onBack, 
    initialScale, 
    initialFacets, 
    initialEdges,
    initialFeatures
}) => {
  // If initialScale is provided, start in DRAW_FACET mode, otherwise CALIBRATE
  const [mode, setMode] = useState<ToolMode>(initialScale ? ToolMode.DRAW_FACET : ToolMode.CALIBRATE);
  const [lastToolMode, setLastToolMode] = useState<ToolMode>(initialScale ? ToolMode.DRAW_FACET : ToolMode.CALIBRATE);
  
  const [scalePixelsPerFoot, setScalePixelsPerFoot] = useState<number | null>(initialScale || null);
  
  // -- Configuration State for Tools --
  const [activeFacetType, setActiveFacetType] = useState<FacetType>(FacetType.SHINGLE);
  const [activeEdgeType, setActiveEdgeType] = useState<EdgeType>(EdgeType.RIDGE);
  const [activeFeatureType, setActiveFeatureType] = useState<FeatureType>(FeatureType.DRAIN);
  const [activePitch, setActivePitch] = useState<number>(6); // Default 6/12
  
  // Default Height config for Wall Flashing drawing tool
  const [defaultWallHeight, setDefaultWallHeight] = useState<number>(1.5);

  // -- Data State --
  const [facets, setFacets] = useState<RoofFacet[]>(initialFacets || []);
  const [edges, setEdges] = useState<RoofEdge[]>(initialEdges || []);
  const [features, setFeatures] = useState<RoofFeature[]>(initialFeatures || []);

  // -- Undo/Redo History --
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [future, setFuture] = useState<HistoryState[]>([]);
  
  // -- Selection State --
  const [selectedFacetId, setSelectedFacetId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);

  // -- Calibration State --
  const [calStart, setCalStart] = useState<Point | null>(null);
  const [calEnd, setCalEnd] = useState<Point | null>(null);
  const [calibrationLengthFt, setCalibrationLengthFt] = useState<string>("10");

  // -- Drawing State --
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [mousePos, setMousePos] = useState<Point | null>(null);

  // -- Viewport State (Zoom/Pan) --
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [imgDim, setImgDim] = useState({ w: 0, h: 0 });
  const minZoomRef = useRef<number>(0.1); // updated on image load = fit-to-screen scale

  // Helper: clamp pan so image never leaves the viewport
  const clampPan = (z: number, px: number, py: number, cw: number, ch: number, iw: number, ih: number) => {
    const maxX = Math.max(0, (iw * z - cw) / 2 + cw - iw * z);
    const minX = Math.min(0, -(iw * z - cw));
    const maxY = Math.max(0, (ih * z - ch) / 2 + ch - ih * z);
    const minY = Math.min(0, -(ih * z - ch));
    // If image smaller than container, center it
    const clampedX = iw * z <= cw ? (cw - iw * z) / 2 : Math.min(0, Math.max(minX, px));
    const clampedY = ih * z <= ch ? (ch - ih * z) / 2 : Math.min(0, Math.max(minY, py));
    return { x: clampedX, y: clampedY };
  };

  // Handle Image Load to set initial fit
  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
      const w = e.currentTarget.naturalWidth;
      const h = e.currentTarget.naturalHeight;
      setImgDim({ w, h });

      if (containerRef.current) {
          const cw = containerRef.current.clientWidth;
          const ch = containerRef.current.clientHeight;
          // Fit image with no padding -- exact fit so no black borders at min zoom
          const fitScale = Math.min(cw / w, ch / h);
          minZoomRef.current = fitScale;
          const x = (cw - w * fitScale) / 2;
          const y = (ch - h * fitScale) / 2;
          setZoom(fitScale);
          setPan({ x, y });
      }
  };

  // --- Undo / Redo Logic ---
  const saveHistory = () => {
    setHistory(prev => [...prev, { facets, edges, features }]);
    setFuture([]); // Clear redo stack on new action
  };

  const undo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    const newHistory = history.slice(0, -1);

    setFuture(prev => [...prev, { facets, edges, features }]); // Save current to future
    setFacets(previous.facets);
    setEdges(previous.edges);
    setFeatures(previous.features);
    setHistory(newHistory);

    // Deselect if item gone
    if (selectedFacetId && !previous.facets.find(f => f.id === selectedFacetId)) setSelectedFacetId(null);
    if (selectedEdgeId && !previous.edges.find(e => e.id === selectedEdgeId)) setSelectedEdgeId(null);
    if (selectedFeatureId && !previous.features.find(f => f.id === selectedFeatureId)) setSelectedFeatureId(null);
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[future.length - 1];
    const newFuture = future.slice(0, -1);

    setHistory(prev => [...prev, { facets, edges, features }]); // Save current to history
    setFacets(next.facets);
    setEdges(next.edges);
    setFeatures(next.features);
    setFuture(newFuture);
  };

  const handleRecenter = () => {
    if (imgDim.w > 0 && containerRef.current) {
        const cw = containerRef.current.clientWidth;
        const ch = containerRef.current.clientHeight;
        const fitScale = Math.min(cw / imgDim.w, ch / imgDim.h);
        minZoomRef.current = fitScale;
        const x = (cw - imgDim.w * fitScale) / 2;
        const y = (ch - imgDim.h * fitScale) / 2;
        setZoom(fitScale);
        setPan({ x, y });
    }
  };

  // Zoom towards the center of the viewport
  const handleZoomBtn = (factor: number) => {
      if (!containerRef.current) return;
      
      const { width, height } = containerRef.current.getBoundingClientRect();
      const cx = width / 2;
      const cy = height / 2;

      const oldZoom = zoom;
      const newZoom = Math.max(minZoomRef.current, Math.min(10, oldZoom * factor));

      const imageX = (cx - pan.x) / oldZoom;
      const imageY = (cy - pan.y) / oldZoom;

      const rawPanX = cx - imageX * newZoom;
      const rawPanY = cy - imageY * newZoom;
      const clamped = clampPan(newZoom, rawPanX, rawPanY, width, height, imgDim.w, imgDim.h);

      setZoom(newZoom);
      setPan(clamped);
  };

  // Zoom towards the mouse cursor
  const handleWheel = (e: WheelEvent) => {
      if (!containerRef.current) return;
      
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const oldZoom = zoom;
      const newZoom = Math.max(minZoomRef.current, Math.min(10, oldZoom * factor));

      const imageX = (mouseX - pan.x) / oldZoom;
      const imageY = (mouseY - pan.y) / oldZoom;

      const rawPanX = mouseX - imageX * newZoom;
      const rawPanY = mouseY - imageY * newZoom;
      const clamped = clampPan(newZoom, rawPanX, rawPanY, rect.width, rect.height, imgDim.w, imgDim.h);

      setZoom(newZoom);
      setPan(clamped);
  };

  // Helper: Get Image Coordinates from Mouse Event
  const getImageCoords = (e: MouseEvent): Point => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    
    return {
      x: (clientX - pan.x) / zoom,
      y: (clientY - pan.y) / zoom,
    };
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (isPanning) {
        if (!containerRef.current) return;
        const { width, height } = containerRef.current.getBoundingClientRect();
        const rawX = e.clientX - panStart.x;
        const rawY = e.clientY - panStart.y;
        const clamped = clampPan(zoom, rawX, rawY, width, height, imgDim.w, imgDim.h);
        setPan(clamped);
        return;
    }
    setMousePos(getImageCoords(e));
  };

  const handleMouseDown = (e: MouseEvent) => {
      // Middle click or Spacebar mode for Pan
      if (e.button === 1 || mode === ToolMode.PAN) {
          setIsPanning(true);
          setPanStart({
              x: e.clientX - pan.x,
              y: e.clientY - pan.y
          });
          e.preventDefault();
      }
  };

  const handleMouseUp = () => {
      setIsPanning(false);
  };

  const handleClick = (e: MouseEvent) => {
    if (isAnalyzing || isPanning) return;
    if (mode === ToolMode.PAN) return;

    const p = getImageCoords(e);

    // 1. Calibration Mode
    if (mode === ToolMode.CALIBRATE) {
      if (!calStart) {
        setCalStart(p);
      } else if (!calEnd) {
        setCalEnd(p);
      }
      return;
    }

    // 2. Select Mode
    if (mode === ToolMode.SELECT) {
        // A. Try selecting a Facet
        let foundFacet = false;
        for (let i = facets.length - 1; i >= 0; i--) {
            if (isPointInPolygon(p, facets[i].points)) {
                setSelectedFacetId(facets[i].id);
                setSelectedEdgeId(null);
                setSelectedFeatureId(null);
                foundFacet = true;
                break;
            }
        }
        
        // B. Try selecting a Feature
        if (!foundFacet) {
            let foundFeature = false;
            const hitRadius = 10 / zoom;
            for (let i = features.length - 1; i >= 0; i--) {
                if (calculateDistance(p, features[i].point) < hitRadius) {
                    setSelectedFeatureId(features[i].id);
                    setSelectedFacetId(null);
                    setSelectedEdgeId(null);
                    foundFeature = true;
                    break;
                }
            }

            // C. Try selecting an Edge
            if (!foundFeature) {
                let foundEdge = false;
                const tolerance = 15 / zoom;
                for (let i = edges.length - 1; i >= 0; i--) {
                    if (isPointNearPolyline(p, edges[i].points, tolerance)) {
                        setSelectedEdgeId(edges[i].id);
                        setSelectedFacetId(null);
                        setSelectedFeatureId(null);
                        foundEdge = true;
                        break;
                    }
                }

                if (!foundEdge) {
                    setSelectedFacetId(null);
                    setSelectedEdgeId(null);
                    setSelectedFeatureId(null);
                }
            }
        }
        return;
    }

    // 3. Drawing Modes
    if (mode === ToolMode.DRAW_FACET) {
      if (currentPoints.length > 2) {
        const start = currentPoints[0];
        const dist = calculateDistance(p, start);
        const snapDist = 15 / zoom; 
        if (dist < snapDist) { 
          finishFacet();
          return;
        }
      }
      setCurrentPoints([...currentPoints, p]);
    } else if (mode === ToolMode.DRAW_EDGE) {
       setCurrentPoints([...currentPoints, p]);
    } else if (mode === ToolMode.DRAW_FEATURE) {
        // Instant place
        saveHistory();
        const newFeature: RoofFeature = {
            id: crypto.randomUUID(),
            point: p,
            type: activeFeatureType
        };
        setFeatures([...features, newFeature]);
    }
  };

  // Double Click Handler for finishing shapes
  const handleDoubleClick = (e: MouseEvent) => {
    if (mode === ToolMode.DRAW_FACET) {
        finishFacet();
    } else if (mode === ToolMode.DRAW_EDGE) {
        finishEdge();
    }
  };

  // Allow "Enter" key to finish an edge
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Undo/Redo Shortcuts
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
         e.preventDefault();
         if (e.shiftKey) {
             redo();
         } else {
             undo();
         }
         return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
          e.preventDefault();
          redo();
          return;
      }

      if (e.key === 'Enter') {
        if (mode === ToolMode.DRAW_EDGE && currentPoints.length > 1) {
          finishEdge();
        } else if (mode === ToolMode.DRAW_FACET && currentPoints.length > 2) {
          finishFacet();
        }
      }
      if (e.key === 'Escape') {
        setCurrentPoints([]);
        if (mode === ToolMode.SELECT) {
             setSelectedFacetId(null);
             setSelectedEdgeId(null);
             setSelectedFeatureId(null);
        }
      }
      if (e.code === 'Space' && !e.repeat) {
          setLastToolMode(mode);
          setMode(ToolMode.PAN);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') {
            setMode(lastToolMode);
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
    };
  }, [mode, currentPoints, lastToolMode, history, future, facets, edges, features]); 


  const handleCalibrationConfirm = () => {
    if (calStart && calEnd && calibrationLengthFt) {
      const distPixels = calculateDistance(calStart, calEnd);
      const lengthFt = parseFloat(calibrationLengthFt);
      if (!isNaN(lengthFt) && lengthFt > 0) {
        setScalePixelsPerFoot(distPixels / lengthFt);
        // Reset calibration points so lines don't persist
        setCalStart(null);
        setCalEnd(null);
        setMode(ToolMode.DRAW_FACET);
        setLastToolMode(ToolMode.DRAW_FACET);
      }
    }
  };

  const finishFacet = () => {
    // Filter duplicates
    const uniquePoints = currentPoints.filter((p, i, arr) => {
        if (i === 0) return true;
        return calculateDistance(p, arr[i-1]) > 5 / zoom; 
    });

    if (uniquePoints.length < 3) return;

    saveHistory(); 

    const newFacet: RoofFacet = {
      id: crypto.randomUUID(),
      points: [...uniquePoints],
      type: activeFacetType,
      pitch: activePitch,
      label: `${activeFacetType} (${activePitch}/12)`,
    };
    setFacets([...facets, newFacet]);
    setCurrentPoints([]);
  };

  const finishEdge = () => {
    const uniquePoints = currentPoints.filter((p, i, arr) => {
        if (i === 0) return true;
        return calculateDistance(p, arr[i-1]) > 5 / zoom;
    });

    if (uniquePoints.length < 2) return;

    saveHistory(); 

    const newEdge: RoofEdge = {
      id: crypto.randomUUID(),
      points: [...uniquePoints],
      type: activeEdgeType,
      wallHeight: activeEdgeType === EdgeType.FLASHING_WALL ? defaultWallHeight : undefined
    };
    setEdges([...edges, newEdge]);
    setCurrentPoints([]);
  };

  const startRecalibration = () => {
    setCalStart(null);
    setCalEnd(null);
    setMode(ToolMode.CALIBRATE);
  };

  const deleteFacet = (id: string) => {
      saveHistory(); 
      setFacets(facets.filter(f => f.id !== id));
      if (selectedFacetId === id) setSelectedFacetId(null);
  }
  
  const deleteEdge = (id: string) => {
      saveHistory(); 
      setEdges(edges.filter(e => e.id !== id));
      if (selectedEdgeId === id) setSelectedEdgeId(null);
  };
  
  const deleteFeature = (id: string) => {
      saveHistory();
      setFeatures(features.filter(f => f.id !== id));
      if (selectedFeatureId === id) setSelectedFeatureId(null);
  };

  const updateSelectedFacet = (updates: Partial<RoofFacet>) => {
      if (!selectedFacetId) return;
      saveHistory(); 
      setFacets(facets.map(f => {
          if (f.id === selectedFacetId) {
              const updated = { ...f, ...updates };
              if (updates.type || updates.pitch !== undefined) {
                  updated.label = `${updated.type} (${updated.pitch}/12)`;
              }
              return updated;
          }
          return f;
      }));
  };

  const updateSelectedEdge = (updates: Partial<RoofEdge>) => {
      if (!selectedEdgeId) return;
      saveHistory();
      setEdges(edges.map(e => e.id === selectedEdgeId ? { ...e, ...updates } : e));
  };

  const handleFinishReport = () => {
    let finalFacets = [...facets];
    let finalEdges = [...edges];
    let finalFeatures = [...features];

    if (currentPoints.length > 0) {
       const uniquePoints = currentPoints.filter((p, i, arr) => {
          if (i === 0) return true;
          return calculateDistance(p, arr[i-1]) > 5 / zoom;
       });

       if (mode === ToolMode.DRAW_FACET && uniquePoints.length > 2) {
         finalFacets.push({
            id: crypto.randomUUID(),
            points: [...uniquePoints],
            type: activeFacetType,
            pitch: activePitch,
            label: `${activeFacetType} (${activePitch}/12)`,
         });
       } else if (mode === ToolMode.DRAW_EDGE && uniquePoints.length > 1) {
         finalEdges.push({
            id: crypto.randomUUID(),
            points: [...uniquePoints],
            type: activeEdgeType,
            wallHeight: activeEdgeType === EdgeType.FLASHING_WALL ? defaultWallHeight : undefined
         });
       }
    }

    if (scalePixelsPerFoot && (finalFacets.length > 0 || finalEdges.length > 0)) {
      onComplete(finalFacets, finalEdges, finalFeatures, scalePixelsPerFoot, { width: imgDim.w, height: imgDim.h });
    }
  };

  const selectedFacet = facets.find(f => f.id === selectedFacetId);
  const selectedEdge = edges.find(e => e.id === selectedEdgeId);
  const selectedFeature = features.find(f => f.id === selectedFeatureId);

  // -- Scale Bar Renderer --
  const renderScaleBar = () => {
      if (!scalePixelsPerFoot) return null;
      
      const screenPixelsPerFoot = scalePixelsPerFoot * zoom;
      const maxBarWidth = 200; 
      const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500];
      let displayFeet = 1;
      
      for (const step of steps) {
          if (step * screenPixelsPerFoot > maxBarWidth) break;
          displayFeet = step;
      }
      
      const barWidth = displayFeet * screenPixelsPerFoot;

      return (
          <div className="absolute bottom-6 right-6 z-20 pointer-events-none">
              <div className="bg-slate-900/80 backdrop-blur-md border border-slate-600 px-3 py-2 rounded-lg shadow-2xl flex flex-col items-center">
                  <div className="flex justify-between w-full text-[10px] text-slate-300 font-mono mb-1 w-full">
                      <span>0</span>
                      <span>{displayFeet} ft</span>
                  </div>
                  <div style={{ width: barWidth }} className="h-2 border-x border-b border-white relative">
                      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 h-1 w-px bg-white/50"></div>
                  </div>
              </div>
          </div>
      );
  };

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-white overflow-hidden">
        {/* Top Header */}
        <div className="h-14 shrink-0 border-b border-slate-700 flex items-center justify-between px-4 bg-slate-800 z-20">
            <div className="flex items-center">
                <button onClick={onBack} className="flex items-center text-slate-400 hover:text-white mr-4">
                    <ArrowLeft size={18} className="mr-1" /> Back
                </button>
                <div className="h-6 w-px bg-slate-600 mx-2"></div>
                <h2 className="font-bold text-lg hidden md:block mr-4">Roof Measurements</h2>
                
                {/* Undo / Redo Buttons */}
                <div className="flex items-center bg-slate-700/50 rounded-lg p-1 ml-2">
                    <button 
                        onClick={undo}
                        disabled={history.length === 0}
                        className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-600 rounded disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        title="Undo (Ctrl+Z)"
                    >
                        <Undo2 size={18} />
                    </button>
                    <div className="w-px h-4 bg-slate-600 mx-1"></div>
                    <button 
                        onClick={redo}
                        disabled={future.length === 0}
                        className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-600 rounded disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        title="Redo (Ctrl+Y)"
                    >
                        <Redo2 size={18} />
                    </button>
                </div>
            </div>

            <button 
                onClick={handleFinishReport}
                disabled={!scalePixelsPerFoot || isAnalyzing}
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-4 py-1.5 rounded-lg font-bold text-sm flex items-center"
            >
                {isAnalyzing ? "Analyzing..." : "Finish Report"}
                <Check size={16} className="ml-2" />
            </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
            {/* Left Sidebar: Tools */}
            <div className="w-72 bg-slate-800 border-r border-slate-700 flex flex-col overflow-y-auto shrink-0 z-20">
                
                {/* 1. Calibration Status */}
                <div className="p-4 border-b border-slate-700">
                    <div className="flex items-center justify-between mb-2">
                         <span className="text-xs font-bold uppercase text-slate-400">Scale</span>
                         {scalePixelsPerFoot && (
                           <button onClick={startRecalibration} className="flex items-center text-xs text-blue-400 hover:underline">
                              <Scale size={12} className="mr-1"/> Recalibrate
                           </button>
                         )}
                    </div>
                    {scalePixelsPerFoot ? (
                        <div className="flex flex-col gap-1">
                             <div className="text-sm text-emerald-400 flex items-center">
                                <Check size={14} className="mr-1"/> Calibrated
                            </div>
                            <div className="text-[10px] text-slate-500">
                                1 ft = {scalePixelsPerFoot.toFixed(2)} px
                            </div>
                        </div>
                    ) : (
                        <button 
                          onClick={() => setMode(ToolMode.CALIBRATE)}
                          className={`w-full flex items-center justify-center py-2 rounded border ${mode === ToolMode.CALIBRATE ? 'bg-blue-600 border-blue-500' : 'border-slate-600 text-slate-400 hover:bg-slate-700'}`}
                        >
                            <Ruler size={16} className="mr-2"/> Calibrate
                        </button>
                    )}
                </div>

                {/* EDIT SELECTED PANELS */}
                {mode === ToolMode.SELECT && selectedFacet && (
                    <div className="p-4 border-b border-slate-700 bg-slate-700/30 animate-in slide-in-from-left-2">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="font-bold text-white flex items-center text-sm"><Edit3 size={16} className="mr-2"/> Edit Facet</h3>
                            <button onClick={() => deleteFacet(selectedFacet.id)} className="text-red-400 hover:text-red-300 p-1"><Trash2 size={16}/></button>
                        </div>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs text-slate-400 mb-1 block">Label</label>
                                <input 
                                    type="text" 
                                    value={selectedFacet.label}
                                    onChange={(e) => updateSelectedFacet({ label: e.target.value })}
                                    className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm text-white focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="text-xs text-slate-400 mb-1 block">Material</label>
                                <select 
                                    value={selectedFacet.type}
                                    onChange={(e) => updateSelectedFacet({ type: e.target.value as FacetType })}
                                    className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm text-white focus:border-blue-500 outline-none"
                                >
                                    {Object.values(FacetType).map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs text-slate-400 mb-1 block flex justify-between">
                                    <span>Pitch (Slope)</span>
                                    <span className="text-white font-mono">{selectedFacet.pitch}/12</span>
                                </label>
                                <input 
                                    type="range" 
                                    min="0" max="24" step="1"
                                    value={selectedFacet.pitch}
                                    onChange={(e) => updateSelectedFacet({ pitch: parseInt(e.target.value) })}
                                    className="w-full h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                        </div>
                    </div>
                )}
                
                {mode === ToolMode.SELECT && selectedEdge && (
                    <div className="p-4 border-b border-slate-700 bg-slate-700/30 animate-in slide-in-from-left-2">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="font-bold text-white flex items-center text-sm"><Edit3 size={16} className="mr-2"/> Edit Line</h3>
                            <button onClick={() => deleteEdge(selectedEdge.id)} className="text-red-400 hover:text-red-300 p-1"><Trash2 size={16}/></button>
                        </div>
                        <div className="space-y-4">
                             <div>
                                <label className="text-xs text-slate-400 mb-1 block">Line Type</label>
                                <select 
                                    value={selectedEdge.type}
                                    onChange={(e) => updateSelectedEdge({ type: e.target.value as EdgeType })}
                                    className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm text-white focus:border-blue-500 outline-none"
                                >
                                     {Object.values(EdgeType).map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                             </div>
                             {selectedEdge.type === EdgeType.FLASHING_WALL && (
                                 <div>
                                    <label className="text-xs text-slate-400 mb-1 block">Wall Height (ft)</label>
                                    <input 
                                        type="number"
                                        min="0"
                                        max="10"
                                        step="0.5"
                                        value={selectedEdge.wallHeight || 1.5}
                                        onChange={(e) => updateSelectedEdge({ wallHeight: parseFloat(e.target.value) })}
                                        className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm text-white focus:border-blue-500 outline-none"
                                    />
                                 </div>
                             )}
                        </div>
                    </div>
                )}
                
                {mode === ToolMode.SELECT && selectedFeature && (
                    <div className="p-4 border-b border-slate-700 bg-slate-700/30 animate-in slide-in-from-left-2">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="font-bold text-white flex items-center text-sm"><CircleDot size={16} className="mr-2"/> Edit Feature</h3>
                            <button onClick={() => deleteFeature(selectedFeature.id)} className="text-red-400 hover:text-red-300 p-1"><Trash2 size={16}/></button>
                        </div>
                        <div className="space-y-4">
                             <div>
                                <label className="text-xs text-slate-400 mb-1 block">Type</label>
                                <div className="text-sm font-bold text-white">{selectedFeature.type}</div>
                             </div>
                        </div>
                    </div>
                )}

                {/* NORMAL TOOLS */}
                {!selectedFacet && !selectedEdge && !selectedFeature && (
                    <>
                        <div className="p-4 border-b border-slate-700">
                             <button 
                                onClick={() => {
                                    setMode(ToolMode.SELECT);
                                    setCurrentPoints([]);
                                    setSelectedFacetId(null);
                                    setSelectedEdgeId(null);
                                    setSelectedFeatureId(null);
                                }}
                                className={`w-full flex items-center px-3 py-2 rounded-lg transition-colors ${mode === ToolMode.SELECT ? 'bg-slate-600 text-white ring-2 ring-blue-500' : 'hover:bg-slate-700 text-slate-300'}`}
                            >
                                <MousePointer2 size={18} className="mr-2" />
                                <span className="font-semibold">Select / Edit</span>
                            </button>
                        </div>

                        <div className="p-4 border-b border-slate-700">
                            <button 
                                onClick={() => {
                                    setMode(ToolMode.DRAW_FACET);
                                    setCurrentPoints([]);
                                    setSelectedFacetId(null);
                                    setSelectedEdgeId(null);
                                    setSelectedFeatureId(null);
                                }}
                                className={`w-full flex items-center mb-3 px-3 py-2 rounded-lg transition-colors ${mode === ToolMode.DRAW_FACET ? 'bg-indigo-600 text-white' : 'hover:bg-slate-700 text-slate-300'}`}
                            >
                                <Layers size={18} className="mr-2" />
                                <span className="font-semibold">Draw Facets</span>
                            </button>
                            
                            {mode === ToolMode.DRAW_FACET && (
                                <div className="space-y-3 pl-2 animate-in slide-in-from-left-2">
                                    <div>
                                        <label className="text-xs text-slate-400 mb-1 block">Material Type</label>
                                        <div className="grid grid-cols-2 gap-1">
                                            {Object.values(FacetType).map(t => (
                                                <button 
                                                    key={t}
                                                    onClick={() => setActiveFacetType(t)}
                                                    className={`text-xs px-2 py-1 rounded border ${activeFacetType === t ? 'bg-indigo-900 border-indigo-500 text-white' : 'border-slate-600 text-slate-400 hover:bg-slate-700'}`}
                                                >
                                                    {t}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs text-slate-400 mb-1 block flex justify-between">
                                            <span>Pitch (Slope)</span>
                                            <span className="text-white font-mono">{activePitch}/12</span>
                                        </label>
                                        <input 
                                            type="range" 
                                            min="0" max="24" step="1"
                                            value={activePitch}
                                            onChange={(e) => setActivePitch(parseInt(e.target.value))}
                                            className="w-full h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-b border-slate-700">
                            <button 
                                onClick={() => {
                                    setMode(ToolMode.DRAW_EDGE);
                                    setCurrentPoints([]);
                                    setSelectedFacetId(null);
                                    setSelectedEdgeId(null);
                                    setSelectedFeatureId(null);
                                }}
                                className={`w-full flex items-center mb-3 px-3 py-2 rounded-lg transition-colors ${mode === ToolMode.DRAW_EDGE ? 'bg-emerald-600 text-white' : 'hover:bg-slate-700 text-slate-300'}`}
                            >
                                <PenTool size={18} className="mr-2" />
                                <span className="font-semibold">Draw Lines</span>
                            </button>
                            
                            {mode === ToolMode.DRAW_EDGE && (
                                <div className="pl-2 animate-in slide-in-from-left-2">
                                    <label className="text-xs text-slate-400 mb-1 block">Line Component</label>
                                    <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                                        {Object.values(EdgeType).map(t => (
                                            <button 
                                                key={t}
                                                onClick={() => setActiveEdgeType(t)}
                                                className={`flex items-center text-xs px-2 py-1.5 rounded border text-left ${activeEdgeType === t ? 'bg-emerald-900/50 border-emerald-500 text-white' : 'border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                                            >   
                                                <div className="w-3 h-3 rounded-full mr-2" style={{backgroundColor: getEdgeColor(t)}}></div>
                                                {t}
                                            </button>
                                        ))}
                                    </div>

                                    {activeEdgeType === EdgeType.FLASHING_WALL && (
                                        <div className="mt-3 pt-3 border-t border-slate-700">
                                            <label className="text-xs text-emerald-400 font-bold mb-1 block">Default Wall Height (ft)</label>
                                            <div className="flex gap-2">
                                                <input 
                                                    type="number"
                                                    min="0"
                                                    max="10"
                                                    step="0.5"
                                                    value={defaultWallHeight}
                                                    onChange={(e) => setDefaultWallHeight(parseFloat(e.target.value))}
                                                    className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm text-white focus:border-emerald-500 outline-none"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* FEATURES (DRAINS/SCUPPERS) */}
                        <div className="p-4 border-b border-slate-700">
                            <button 
                                onClick={() => {
                                    setMode(ToolMode.DRAW_FEATURE);
                                    setCurrentPoints([]);
                                    setSelectedFacetId(null);
                                    setSelectedEdgeId(null);
                                    setSelectedFeatureId(null);
                                }}
                                className={`w-full flex items-center mb-3 px-3 py-2 rounded-lg transition-colors ${mode === ToolMode.DRAW_FEATURE ? 'bg-orange-600 text-white' : 'hover:bg-slate-700 text-slate-300'}`}
                            >
                                <CircleDot size={18} className="mr-2" />
                                <span className="font-semibold">Draw Features</span>
                            </button>

                             {mode === ToolMode.DRAW_FEATURE && (
                                <div className="pl-2 animate-in slide-in-from-left-2">
                                    <label className="text-xs text-slate-400 mb-1 block">Feature Type</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {Object.values(FeatureType).map(t => (
                                            <button 
                                                key={t}
                                                onClick={() => setActiveFeatureType(t)}
                                                className={`flex items-center justify-center text-xs px-2 py-2 rounded border text-center ${activeFeatureType === t ? 'bg-orange-900/50 border-orange-500 text-white' : 'border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                                            >   
                                                <div className="w-2 h-2 rounded-full mr-1" style={{backgroundColor: getFeatureColor(t)}}></div>
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                             )}
                        </div>
                    </>
                )}

                {/* Layer Management */}
                <div className="flex-1 p-4 overflow-y-auto">
                    <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Layers</h3>
                    
                    {/* Features Count */}
                    {(features.length > 0) && (
                        <div className="mb-4 bg-slate-800/50 p-2 rounded border border-slate-700">
                            <h4 className="text-[10px] font-bold text-slate-400 mb-1 flex items-center"><Droplets size={10} className="mr-1"/> Totals</h4>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-sky-400">Drains:</span>
                                    <span className="font-mono">{features.filter(f => f.type === FeatureType.DRAIN).length}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-amber-400">Scuppers:</span>
                                    <span className="font-mono">{features.filter(f => f.type === FeatureType.SCUPPER).length}</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {facets.length === 0 && edges.length === 0 && features.length === 0 && (
                        <p className="text-xs text-slate-600 italic">No items drawn.</p>
                    )}
                    
                    {/* Facet List */}
                    {facets.map(f => (
                         <div 
                            key={f.id} 
                            onClick={() => {
                                setMode(ToolMode.SELECT);
                                setSelectedFacetId(f.id);
                                setSelectedEdgeId(null);
                                setSelectedFeatureId(null);
                            }}
                            className={`flex justify-between items-center text-xs text-slate-300 py-1 px-2 rounded group cursor-pointer ${selectedFacetId === f.id ? 'bg-blue-900/50 border border-blue-500/50' : 'hover:bg-slate-700/50 border border-transparent'}`}
                         >
                             <div className="flex flex-col truncate">
                                <span className="font-medium">{f.label}</span>
                             </div>
                             <span className="text-slate-500 text-[10px] ml-2">{f.pitch}/12</span>
                         </div>
                    ))}

                    {/* Edge List */}
                    {edges.map((e, i) => (
                         <div 
                            key={e.id} 
                            onClick={() => {
                                setMode(ToolMode.SELECT);
                                setSelectedEdgeId(e.id);
                                setSelectedFacetId(null);
                                setSelectedFeatureId(null);
                            }}
                            className={`flex justify-between items-center text-xs text-slate-300 py-1 px-2 rounded group cursor-pointer ${selectedEdgeId === e.id ? 'bg-blue-900/50 border border-blue-500/50' : 'hover:bg-slate-700/50 border border-transparent'}`}
                         >
                             <div className="flex items-center truncate">
                                <div className="w-2 h-2 rounded-full mr-2" style={{backgroundColor: getEdgeColor(e.type)}}></div>
                                <span>{e.type} {i+1}</span>
                             </div>
                             <button onClick={() => deleteEdge(e.id)} className="text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100"><Trash2 size={12}/></button>
                         </div>
                    ))}
                    
                    {/* Feature List */}
                     {features.map((f, i) => (
                         <div 
                            key={f.id} 
                            onClick={() => {
                                setMode(ToolMode.SELECT);
                                setSelectedFeatureId(f.id);
                                setSelectedFacetId(null);
                                setSelectedEdgeId(null);
                            }}
                            className={`flex justify-between items-center text-xs text-slate-300 py-1 px-2 rounded group cursor-pointer ${selectedFeatureId === f.id ? 'bg-blue-900/50 border border-blue-500/50' : 'hover:bg-slate-700/50 border border-transparent'}`}
                         >
                             <div className="flex items-center truncate">
                                <div className="w-2 h-2 rounded-full mr-2" style={{backgroundColor: getFeatureColor(f.type)}}></div>
                                <span>{f.type} {i+1}</span>
                             </div>
                             <button onClick={() => deleteFeature(f.id)} className="text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100"><Trash2 size={12}/></button>
                         </div>
                    ))}
                </div>
            </div>

            {/* Main Canvas Area */}
            <div className="flex-1 relative bg-slate-950 flex flex-col overflow-hidden">
                
                {/* Info Bar */}
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-slate-900/80 backdrop-blur px-4 py-2 rounded-full border border-slate-700 text-xs text-slate-300 shadow-xl pointer-events-none">
                     {mode === ToolMode.CALIBRATE && "Click start and end points of a known distance."}
                     {mode === ToolMode.SELECT && "Click a shape, line, or feature to edit."}
                     {mode === ToolMode.DRAW_FACET && "Click corners. Double-click to finish."}
                     {mode === ToolMode.DRAW_EDGE && "Click points. Double-click or Enter to finish."}
                     {mode === ToolMode.DRAW_FEATURE && `Click to place a ${activeFeatureType}.`}
                     {mode === ToolMode.PAN && "Drag to move the image. Press Space to toggle."}
                </div>

                {/* Zoom Controls */}
                <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
                    <button onClick={() => handleZoomBtn(1.2)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-600 shadow-lg text-white" title="Zoom In">
                        <ZoomIn size={20} />
                    </button>
                    <button onClick={() => handleZoomBtn(0.8)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-600 shadow-lg text-white" title="Zoom Out">
                        <ZoomOut size={20} />
                    </button>
                    <button onClick={handleRecenter} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-600 shadow-lg text-white" title="Fit to Screen">
                        <Maximize size={20} />
                    </button>
                </div>

                {/* Canvas Container */}
                <div 
                    ref={containerRef}
                    className="w-full h-full relative bg-slate-950 overflow-hidden cursor-crosshair"
                    onMouseMove={handleMouseMove}
                    onMouseDown={handleMouseDown}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                    onClick={handleClick}
                    onDoubleClick={handleDoubleClick}
                    onWheel={handleWheel}
                    style={{ cursor: mode === ToolMode.PAN || isPanning ? 'grab' : (mode === ToolMode.SELECT ? 'default' : 'crosshair') }}
                >
                    {/* Transform Wrapper */}
                    <div 
                        style={{ 
                            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, 
                            transformOrigin: '0 0',
                            width: imgDim.w || '100%',
                            height: imgDim.h || '100%',
                            transition: isPanning ? 'none' : 'transform 0.1s ease-out'
                        }}
                        className="relative"
                    >
                        {/* Background Image - Natural Size */}
                        <img 
                            src={imageSrc} 
                            onLoad={handleImageLoad}
                            draggable={false}
                            className="absolute top-0 left-0 max-w-none select-none pointer-events-none"
                            alt="Roof" 
                        />

                        {/* SVG Overlay - Natural Size */}
                        {imgDim.w > 0 && (
                            <svg 
                                width={imgDim.w} 
                                height={imgDim.h} 
                                viewBox={`0 0 ${imgDim.w} ${imgDim.h}`}
                                className="absolute top-0 left-0 pointer-events-none"
                            >
                                {/* 1. Drawn Facets */}
                                {facets.map(poly => {
                                    const isSelected = selectedFacetId === poly.id;
                                    
                                    // Calculate Area label
                                    let areaLabel = "";
                                    if (scalePixelsPerFoot && poly.points.length > 2) {
                                        const pxArea = calculatePolygonAreaPixels(poly.points);
                                        // Sq Ft = (pxArea / scale^2) * pitchMult
                                        const sqFt = (pxArea / (scalePixelsPerFoot * scalePixelsPerFoot)) * getPitchMultiplier(poly.pitch);
                                        areaLabel = `${Math.round(sqFt)} sq ft`;
                                    }

                                    return (
                                        <g key={poly.id}>
                                            <polygon 
                                                points={poly.points.map(p => `${p.x},${p.y}`).join(' ')}
                                                fill={getFacetColor(poly.type)}
                                                stroke={isSelected ? '#3b82f6' : getFacetColor(poly.type).replace('0.3', '1').replace('0.4', '1')}
                                                strokeWidth={(isSelected ? 4 : 2) / zoom} // Scale stroke with zoom
                                                strokeDasharray={isSelected ? `${8/zoom} ${4/zoom}` : "0"}
                                            />
                                            {/* Labels Center */}
                                            {poly.points.length > 0 && (
                                                <text 
                                                    x={poly.points.reduce((acc, p) => acc + p.x, 0) / poly.points.length} 
                                                    y={poly.points.reduce((acc, p) => acc + p.y, 0) / poly.points.length} 
                                                    fill="white" 
                                                    fontSize={Math.max(10, 14 / zoom)} // Scale font with zoom
                                                    fontWeight="bold"
                                                    textAnchor="middle"
                                                    filter="drop-shadow(0px 1px 2px black)"
                                                >
                                                    <tspan x={poly.points.reduce((acc, p) => acc + p.x, 0) / poly.points.length} dy="0">{poly.pitch}/12</tspan>
                                                    {areaLabel && (
                                                        <tspan x={poly.points.reduce((acc, p) => acc + p.x, 0) / poly.points.length} dy={16/zoom} fontSize={Math.max(9, 11/zoom)}>{areaLabel}</tspan>
                                                    )}
                                                </text>
                                            )}
                                        </g>
                                    );
                                })}

                                {/* 2. Drawn Edges (Per-Segment Measurements) */}
                                {edges.map(edge => {
                                    const isSelected = selectedEdgeId === edge.id;
                                    return (
                                        <g key={edge.id}>
                                            <polyline 
                                                points={edge.points.map(p => `${p.x},${p.y}`).join(' ')}
                                                fill="none"
                                                stroke={isSelected ? '#3b82f6' : getEdgeColor(edge.type)}
                                                strokeWidth={(isSelected ? 6 : 4) / zoom} // Scale stroke
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeDasharray={isSelected ? `${8/zoom} ${4/zoom}` : "0"}
                                            />
                                            {/* Edge Measurement Labels per Segment */}
                                            {edge.points.map((p, i) => {
                                                if (i === edge.points.length - 1) return null;
                                                const pNext = edge.points[i+1];
                                                const midX = (p.x + pNext.x) / 2;
                                                const midY = (p.y + pNext.y) / 2;
                                                
                                                let label = "";
                                                if (scalePixelsPerFoot) {
                                                    const segLen = calculateDistance(p, pNext) / scalePixelsPerFoot;
                                                    label = `${segLen.toFixed(1)}'`;
                                                }

                                                if (!label) return null;

                                                return (
                                                    <text 
                                                        key={i}
                                                        x={midX} 
                                                        y={midY} 
                                                        dy={-5 / zoom} 
                                                        textAnchor="middle" 
                                                        fill="white" 
                                                        fontSize={Math.max(10, 12 / zoom)}
                                                        fontWeight="bold"
                                                        filter="drop-shadow(0px 1px 2px black)"
                                                        className="select-none"
                                                    >
                                                        {label}
                                                    </text>
                                                );
                                            })}
                                        </g>
                                    );
                                })}

                                {/* 3. Features (Drains/Scuppers) */}
                                {features.map(f => {
                                    const isSelected = selectedFeatureId === f.id;
                                    const color = getFeatureColor(f.type);
                                    const r = 8 / zoom;
                                    
                                    return (
                                        <g key={f.id} transform={`translate(${f.point.x}, ${f.point.y})`}>
                                            <circle 
                                                r={r} 
                                                fill={color} 
                                                stroke={isSelected ? 'white' : 'black'} 
                                                strokeWidth={2/zoom}
                                                opacity={0.9}
                                            />
                                            {f.type === FeatureType.DRAIN && (
                                                <g stroke="black" strokeWidth={2/zoom}>
                                                     <line x1={-r/2} y1={0} x2={r/2} y2={0} />
                                                     <line x1={0} y1={-r/2} x2={0} y2={r/2} />
                                                </g>
                                            )}
                                            {f.type === FeatureType.SCUPPER && (
                                                <rect 
                                                    x={-r/2} y={-r/2} width={r} height={r} 
                                                    fill="white" opacity={0.5} 
                                                />
                                            )}
                                        </g>
                                    );
                                })}

                                {/* 4. Current Drawing State */}
                                {currentPoints.length > 0 && (
                                    <>
                                        {mousePos && (
                                            <line 
                                                x1={currentPoints[currentPoints.length - 1].x}
                                                y1={currentPoints[currentPoints.length - 1].y}
                                                x2={mousePos.x}
                                                y2={mousePos.y}
                                                stroke={mode === ToolMode.DRAW_FACET ? "white" : getEdgeColor(activeEdgeType)}
                                                strokeWidth={2 / zoom}
                                                strokeDasharray={`${4/zoom} ${4/zoom}`}
                                            />
                                        )}
                                        <polyline 
                                            points={currentPoints.map(p => `${p.x},${p.y}`).join(' ')}
                                            fill={mode === ToolMode.DRAW_FACET ? "rgba(255,255,255,0.1)" : "none"}
                                            stroke={mode === ToolMode.DRAW_FACET ? "white" : getEdgeColor(activeEdgeType)}
                                            strokeWidth={2 / zoom}
                                        />
                                        {currentPoints.map((p, i) => (
                                            <circle key={i} cx={p.x} cy={p.y} r={3 / zoom} fill="white" stroke="black" strokeWidth={1/zoom} />
                                        ))}
                                    </>
                                )}

                                {/* 5. Calibration Line */}
                                {mode === ToolMode.CALIBRATE && (
                                    <>
                                        {calStart && <circle cx={calStart.x} cy={calStart.y} r={5 / zoom} fill="#facc15" stroke="black" strokeWidth={1/zoom} />}
                                        {calEnd && <circle cx={calEnd.x} cy={calEnd.y} r={5 / zoom} fill="#facc15" stroke="black" strokeWidth={1/zoom} />}
                                        {calStart && (mousePos || calEnd) && (
                                            <line 
                                                x1={calStart.x} 
                                                y1={calStart.y} 
                                                x2={calEnd ? calEnd.x : mousePos?.x} 
                                                y2={calEnd ? calEnd.y : mousePos?.y} 
                                                stroke="#facc15" 
                                                strokeWidth={2 / zoom} 
                                            />
                                        )}
                                    </>
                                )}
                            </svg>
                        )}
                    </div>
                    
                    {/* Calibration Input Modal */}
                    {mode === ToolMode.CALIBRATE && calStart && calEnd && (
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-800 p-4 rounded-xl shadow-2xl border border-slate-700 animate-in zoom-in-95 pointer-events-auto z-50">
                             <h4 className="text-white font-bold mb-2">Set Known Length</h4>
                             <div className="flex gap-2">
                                 <input 
                                     type="number" 
                                     value={calibrationLengthFt} 
                                     onChange={(e) => setCalibrationLengthFt(e.target.value)}
                                     className="w-24 bg-slate-900 border border-slate-600 rounded px-3 py-1 text-white"
                                     autoFocus
                                 />
                                 <span className="flex items-center text-slate-400 text-sm">ft</span>
                                 <button 
                                     onClick={handleCalibrationConfirm}
                                     className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-1 rounded font-medium"
                                 >
                                     Set
                                 </button>
                             </div>
                        </div>
                    )}

                    {/* Finish Edge Button */}
                    {mode === ToolMode.DRAW_EDGE && currentPoints.length > 1 && (
                        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 pointer-events-auto">
                            <button 
                                onClick={finishEdge}
                                className="bg-emerald-600 text-white px-4 py-2 rounded-full shadow-lg font-bold text-sm hover:scale-105 transition-transform"
                            >
                                Finish Line (Enter)
                            </button>
                        </div>
                    )}
                </div>
            </div>
            {/* Dynamic Scale Bar */}
            {renderScaleBar()}
        </div>
    </div>
  );
};

export default RoofCanvas;