import React, { useState, useRef, useEffect } from 'react';
import { Photo } from '../types';
import { Camera, Upload, Trash2, X, ArrowLeft, Image as ImageIcon, Plus, Edit3, Save, RotateCcw, Palette } from 'lucide-react';

interface PhotoManagerProps {
  photos: Photo[];
  onAddPhoto: (photo: Photo) => void;
  onUpdatePhoto: (photo: Photo) => void;
  onDeletePhoto: (id: string) => void;
  onBack: () => void;
}

const COLORS = [
  { name: 'Red', value: '#ef4444' },
  { name: 'Yellow', value: '#eab308' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'White', value: '#ffffff' },
  { name: 'Black', value: '#000000' },
];

const PhotoManager: React.FC<PhotoManagerProps> = ({ photos, onAddPhoto, onUpdatePhoto, onDeletePhoto, onBack }) => {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<Photo | null>(null);
  
  // Editor State
  const [isEditing, setIsEditing] = useState(false);
  const [editColor, setEditColor] = useState('#ef4444');
  const [isDrawing, setIsDrawing] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null); // For Camera capture
  const editorCanvasRef = useRef<HTMLCanvasElement>(null); // For Annotation

  // --- Camera Logic ---
  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      setCameraStream(stream);
      setIsCameraOpen(true);
    } catch (err) {
      console.error("Camera access denied:", err);
      setCameraError("Could not access camera. Please check permissions or use Upload.");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    if (isCameraOpen && videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [isCameraOpen, cameraStream]);

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        const newPhoto: Photo = {
          id: crypto.randomUUID(),
          url: dataUrl,
          timestamp: Date.now(),
          name: `Photo ${new Date().toLocaleTimeString()}`
        };
        
        onAddPhoto(newPhoto);
        stopCamera();
      }
    }
  };

  // --- File Upload Logic ---
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const newPhoto: Photo = {
            id: crypto.randomUUID(),
            url: event.target.result as string,
            timestamp: Date.now(),
            name: file.name
          };
          onAddPhoto(newPhoto);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // --- Annotation Logic ---
  useEffect(() => {
    if (isEditing && previewPhoto && editorCanvasRef.current) {
      const canvas = editorCanvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.src = previewPhoto.url;
      img.onload = () => {
        // Set canvas to image dimensions
        canvas.width = img.width;
        canvas.height = img.height;
        ctx?.drawImage(img, 0, 0);
      };
    }
  }, [isEditing, previewPhoto]);

  const getCanvasCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = editorCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = (e as React.MouseEvent).clientX;
        clientY = (e as React.MouseEvent).clientY;
    }

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    const ctx = editorCanvasRef.current?.getContext('2d');
    if (ctx) {
        const { x, y } = getCanvasCoordinates(e);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.strokeStyle = editColor;
        ctx.lineWidth = 5; // Adjust thickness relative to image size if needed
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const ctx = editorCanvasRef.current?.getContext('2d');
    if (ctx) {
        const { x, y } = getCanvasCoordinates(e);
        ctx.lineTo(x, y);
        ctx.stroke();
    }
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const ctx = editorCanvasRef.current?.getContext('2d');
    ctx?.closePath();
  };

  const saveEdits = () => {
    if (editorCanvasRef.current && previewPhoto) {
        const newDataUrl = editorCanvasRef.current.toDataURL('image/jpeg', 0.9);
        const updatedPhoto = { ...previewPhoto, url: newDataUrl };
        onUpdatePhoto(updatedPhoto);
        setPreviewPhoto(updatedPhoto); // Update preview
        setIsEditing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col">
      
      {/* Header */}
      <div className="bg-slate-800 border-b border-slate-700 p-4 sticky top-0 z-10 shadow-lg">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center">
            <button onClick={onBack} className="mr-4 p-2 hover:bg-slate-700 rounded-full transition-colors">
              <ArrowLeft size={24} className="text-slate-400 hover:text-white" />
            </button>
            <h1 className="text-2xl font-bold">Project Photos</h1>
          </div>
          <div className="flex gap-2">
             <label className="flex items-center bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg cursor-pointer transition-colors border border-slate-600">
                <Upload size={18} className="mr-2 text-blue-400" />
                <span className="text-sm font-medium hidden sm:inline">Upload</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
             </label>
             <button 
                onClick={startCamera}
                className="flex items-center bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg transition-colors"
             >
                <Camera size={18} className="mr-2" />
                <span className="text-sm font-medium hidden sm:inline">Take Photo</span>
                <span className="sm:hidden">Camera</span>
             </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6 max-w-5xl mx-auto w-full">
        
        {photos.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-slate-700 rounded-2xl bg-slate-800/50">
            <div className="w-16 h-16 bg-slate-700 rounded-full flex items-center justify-center mb-4">
              <ImageIcon size={32} className="text-slate-500" />
            </div>
            <p className="text-slate-400 font-medium">No photos yet.</p>
            <p className="text-sm text-slate-500 mt-1">Take a picture or upload from device.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {photos.map(photo => (
              <div key={photo.id} className="group relative aspect-square bg-slate-800 rounded-xl overflow-hidden border border-slate-700 shadow-md hover:shadow-xl transition-all">
                <img 
                  src={photo.url} 
                  alt={photo.name} 
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={() => setPreviewPhoto(photo)}
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3 pointer-events-none">
                   <div className="flex justify-end pointer-events-auto">
                      <button 
                        onClick={() => onDeletePhoto(photo.id)}
                        className="p-2 bg-red-600/90 text-white rounded-lg hover:bg-red-500 transition-colors shadow-lg"
                      >
                        <Trash2 size={16} />
                      </button>
                   </div>
                   <div className="text-xs text-white/90 truncate font-medium">
                      {photo.name}
                   </div>
                </div>
              </div>
            ))}
            
            {/* Quick Add Button in Grid */}
            <button 
              onClick={startCamera}
              className="aspect-square bg-slate-800/50 hover:bg-slate-800 border-2 border-dashed border-slate-700 hover:border-blue-500/50 rounded-xl flex flex-col items-center justify-center transition-all group"
            >
               <Plus size={32} className="text-slate-600 group-hover:text-blue-400 transition-colors" />
               <span className="text-xs font-bold text-slate-500 group-hover:text-blue-400 mt-2">Add Photo</span>
            </button>
          </div>
        )}
      </div>

      {/* Camera Modal */}
      {isCameraOpen && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col">
           <div className="absolute top-4 right-4 z-20">
             <button onClick={stopCamera} className="p-3 bg-black/50 text-white rounded-full hover:bg-black/70 backdrop-blur">
               <X size={24} />
             </button>
           </div>
           
           <div className="flex-1 relative flex items-center justify-center overflow-hidden">
              {cameraError ? (
                <div className="text-center p-6">
                   <p className="text-red-400 mb-4">{cameraError}</p>
                   <button onClick={stopCamera} className="bg-slate-700 text-white px-4 py-2 rounded">Close</button>
                </div>
              ) : (
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              )}
              <canvas ref={canvasRef} className="hidden" />
           </div>

           {!cameraError && (
             <div className="h-32 bg-black/80 flex items-center justify-center pb-8 pt-4">
                <button 
                  onClick={takePhoto}
                  className="w-20 h-20 bg-white rounded-full border-4 border-slate-300 shadow-lg active:scale-95 transition-transform flex items-center justify-center group"
                >
                   <div className="w-16 h-16 bg-white rounded-full border-2 border-black/10 group-active:bg-slate-200"></div>
                </button>
             </div>
           )}
        </div>
      )}

      {/* Photo Preview / Edit Modal */}
      {previewPhoto && (
        <div className="fixed inset-0 z-[100] bg-black/95 flex flex-col justify-center animate-in zoom-in-95 duration-200">
           
           {/* Top Bar */}
           <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-20 bg-gradient-to-b from-black/80 to-transparent">
              <button 
                 onClick={() => { setPreviewPhoto(null); setIsEditing(false); }}
                 className="p-2 text-white hover:bg-white/10 rounded-full"
              >
                 <X size={24} />
              </button>
              
              {!isEditing ? (
                  <button 
                    onClick={() => setIsEditing(true)}
                    className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-full font-medium shadow-lg transition-colors"
                  >
                    <Edit3 size={16} className="mr-2" /> Annotate
                  </button>
              ) : (
                  <div className="flex gap-2">
                      <button 
                        onClick={() => setIsEditing(false)}
                        className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-full font-medium transition-colors"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={saveEdits}
                        className="flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-full font-medium shadow-lg transition-colors"
                      >
                        <Save size={16} className="mr-2" /> Save
                      </button>
                  </div>
              )}
           </div>

           {/* Content Area */}
           <div className="flex-1 relative flex items-center justify-center overflow-hidden p-4">
              {isEditing ? (
                  <div className="relative shadow-2xl">
                      <canvas 
                        ref={editorCanvasRef}
                        className="max-w-full max-h-[80vh] object-contain bg-black cursor-crosshair touch-none"
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                      />
                  </div>
              ) : (
                  <img 
                    src={previewPhoto.url} 
                    alt={previewPhoto.name} 
                    className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
                  />
              )}
           </div>

           {/* Bottom Bar (Editor Controls or Info) */}
           {isEditing ? (
               <div className="h-20 bg-slate-900 border-t border-slate-800 flex items-center justify-center gap-4 z-20">
                   {COLORS.map(c => (
                       <button
                         key={c.value}
                         onClick={() => setEditColor(c.value)}
                         className={`w-8 h-8 rounded-full border-2 ${editColor === c.value ? 'border-white scale-110' : 'border-transparent opacity-70 hover:opacity-100'} transition-all`}
                         style={{ backgroundColor: c.value }}
                         title={c.name}
                       />
                   ))}
               </div>
           ) : (
               <div className="absolute bottom-8 left-0 right-0 text-center pointer-events-none">
                  <p className="text-white/80 text-sm font-mono">{previewPhoto.name}</p>
                  <p className="text-slate-500 text-xs">{new Date(previewPhoto.timestamp).toLocaleString()}</p>
               </div>
           )}
        </div>
      )}

    </div>
  );
};

export default PhotoManager;