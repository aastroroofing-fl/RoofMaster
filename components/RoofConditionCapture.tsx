import React, { useState, useRef, useCallback } from 'react';
import { RoofConditionEntry } from '../types';
import { Camera, Upload, Plus, Trash2, ChevronRight, ChevronLeft, Eye, Check, X } from 'lucide-react';

interface Props {
  entries: RoofConditionEntry[];
  onUpdate: (entries: RoofConditionEntry[]) => void;
  onFinish: () => void;
  customerName: string;
}

type FlowState = 'menu' | 'describe' | 'review';

const RoofConditionCapture: React.FC<Props> = ({ entries, onUpdate, onFinish, customerName }) => {
  const [flow, setFlow] = useState<FlowState>(entries.length > 0 ? 'review' : 'menu');
  const [currentImages, setCurrentImages] = useState<string[]>([]);
  const [currentTitle, setCurrentTitle] = useState('');
  const [currentDescription, setCurrentDescription] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [reviewIdx, setReviewIdx] = useState(0);

  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const handleCapture = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = ev => {
        if (ev.target?.result) {
          setCurrentImages(prev => [...prev, ev.target!.result as string]);
          setFlow('describe');
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  }, []);

  const openCamera = () => {
    if (cameraRef.current) cameraRef.current.click();
  };

  const openUpload = () => {
    if (uploadRef.current) uploadRef.current.click();
  };

  const addMoreToCurrentEntry = () => {
    if (cameraRef.current) cameraRef.current.click();
  };

  const saveEntry = () => {
    if (currentImages.length === 0) return;
    const entry: RoofConditionEntry = {
      id: `rc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: currentTitle.trim(),
      images: [...currentImages],
      description: currentDescription.trim(),
    };
    if (editingIdx !== null) {
      const updated = [...entries];
      updated[editingIdx] = entry;
      onUpdate(updated);
      setEditingIdx(null);
    } else {
      onUpdate([...entries, entry]);
    }
    setCurrentImages([]);
    setCurrentTitle('');
    setCurrentDescription('');
  };

  const handleSaveAndMore = () => {
    saveEntry();
    setFlow('menu');
  };

  const handleSaveAndReview = () => {
    saveEntry();
    setReviewIdx(editingIdx !== null ? editingIdx : entries.length);
    setFlow('review');
  };

  const handleSaveAndFinish = () => {
    saveEntry();
    onFinish();
  };

  const handleDeleteEntry = (idx: number) => {
    const updated = entries.filter((_, i) => i !== idx);
    onUpdate(updated);
    if (updated.length === 0) {
      setFlow('menu');
    } else {
      setReviewIdx(Math.min(reviewIdx, updated.length - 1));
    }
  };

  const handleEditEntry = (idx: number) => {
    const e = entries[idx];
    setCurrentImages([...e.images]);
    setCurrentTitle(e.title || '');
    setCurrentDescription(e.description);
    setEditingIdx(idx);
    setFlow('describe');
  };

  const removeCurrentImage = (imgIdx: number) => {
    setCurrentImages(prev => prev.filter((_, i) => i !== imgIdx));
  };

  // -- MENU: Take photo or upload --
  if (flow === 'menu') {
    return (
      <div className="fixed inset-0 z-[9980] bg-slate-950 overflow-y-auto" style={{ WebkitOverflowScrolling: "touch" }}>
      <div className="flex flex-col items-center justify-center min-h-full p-6 pb-40 text-center">
        {/* Hidden inputs */}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleCapture} />
        <input ref={uploadRef} type="file" accept="image/*" multiple className="hidden" onChange={handleCapture} />

        <div className="max-w-lg w-full">
          <div className="w-16 h-16 bg-blue-900/30 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Camera className="w-8 h-8 text-blue-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Roof Condition Photos</h1>
          <p className="text-slate-400 text-sm mb-2">{customerName}</p>
          <p className="text-slate-500 text-xs mb-10">
            Capture photos of the current roof condition. These will appear in the proposal.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
            {/* Take Photo */}
            <button
              onClick={openCamera}
              className="group bg-slate-900 p-6 rounded-2xl border-2 border-slate-800 hover:border-blue-500 transition-all flex flex-col items-center"
            >
              <div className="w-14 h-14 bg-blue-900/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Camera className="w-7 h-7 text-blue-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1">Take Photo</h3>
              <p className="text-slate-400 text-xs">Camera opens automatically</p>
            </button>

            {/* Upload */}
            <button
              onClick={openUpload}
              className="group bg-slate-900 p-6 rounded-2xl border-2 border-slate-800 hover:border-emerald-500 transition-all flex flex-col items-center"
            >
              <div className="w-14 h-14 bg-emerald-900/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Upload className="w-7 h-7 text-emerald-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1">Upload Photos</h3>
              <p className="text-slate-400 text-xs">Select from gallery (multiple OK)</p>
            </button>
          </div>

          {/* Existing entries badge */}
          {entries.length > 0 && (
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => { setReviewIdx(0); setFlow('review'); }}
                className="text-blue-400 hover:text-blue-300 text-sm flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-900/20 border border-blue-800/40"
              >
                <Eye size={15} /> Review {entries.length} photo{entries.length !== 1 ? 's' : ''}
              </button>
              <button
                onClick={onFinish}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all hover:scale-105"
              >
                <Check size={16} /> Finish
              </button>
            </div>
          )}

          {/* Skip option */}
          {entries.length === 0 && (
            <button
              onClick={onFinish}
              className="text-slate-400 hover:text-white text-sm mt-4 transition-colors px-5 py-2.5 rounded-xl border border-slate-700 hover:border-slate-500 hover:bg-slate-800"
            >
              Skip -- no condition photos needed
            </button>
          )}
        </div>
      </div>
      </div>
    );
  }

  // -- DESCRIBE: Show captured images + description --
  if (flow === 'describe') {
    return (
      <div className="fixed inset-0 z-[9980] bg-slate-950 overflow-y-auto" style={{ WebkitOverflowScrolling: "touch" }}>
      <div className="p-4 pb-40">
        {/* Hidden inputs for "add more to this entry" */}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleCapture} />
        <input ref={uploadRef} type="file" accept="image/*" multiple className="hidden" onChange={handleCapture} />

        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-3 mb-4">
            <button onClick={() => { setCurrentImages([]); setCurrentTitle(''); setCurrentDescription(''); setEditingIdx(null); setFlow(entries.length > 0 ? 'review' : 'menu'); }}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors">
              <ChevronLeft size={20} />
            </button>
            <h2 className="text-lg font-bold text-white">
              {editingIdx !== null ? 'Edit Entry' : 'New Condition Entry'}
            </h2>
          </div>

          {/* Title */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 mb-4">
            <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1.5">Title</label>
            <input
              type="text"
              value={currentTitle}
              onChange={e => setCurrentTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500"
              placeholder="e.g. North-facing slope, Valley area, Flashing detail..."
            />
          </div>

          {/* Image thumbnails */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 mb-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Photos ({currentImages.length})</span>
              <div className="flex gap-2">
                <button onClick={openCamera} className="flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold">
                  <Camera size={12} /> Take
                </button>
                <button onClick={openUpload} className="flex items-center gap-1 px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-xs font-semibold">
                  <Upload size={12} /> Upload
                </button>
              </div>
            </div>
            {currentImages.length === 0 ? (
              <p className="text-slate-600 text-sm italic text-center py-6">No photos captured yet</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {currentImages.map((img, i) => (
                  <div key={i} className="relative aspect-square rounded-lg overflow-hidden group">
                    <img src={img} alt={`Roof ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeCurrentImage(i)}
                      className="absolute top-1 right-1 w-6 h-6 bg-black/70 hover:bg-red-600 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X size={12} className="text-white" />
                    </button>
                    <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[9px] text-center py-0.5">{i + 1}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Description */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 mb-6">
            <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1.5">Condition Description (optional)</label>
            <textarea
              value={currentDescription}
              onChange={e => setCurrentDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500 resize-y"
              placeholder="Describe the condition shown in these photos..."
            />
          </div>

          {/* Action buttons */}
          <div className="flex flex-col gap-3">
            <div className="flex gap-3">
              <button
                onClick={handleSaveAndReview}
                disabled={currentImages.length === 0}
                className="flex-1 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:text-slate-600 text-white px-4 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all"
              >
                <Eye size={16} /> Review All
              </button>
              <button
                onClick={handleSaveAndMore}
                disabled={currentImages.length === 0}
                className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white px-4 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all"
              >
                <Plus size={16} /> Save &amp; Add More
              </button>
            </div>
            <button
              onClick={handleSaveAndFinish}
              disabled={currentImages.length === 0}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-600 text-white px-4 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all"
            >
              <Check size={16} /> Finish &amp; Continue
            </button>
          </div>
        </div>
      </div>
      </div>
    );
  }

  // -- REVIEW: Browse all entries --
  if (flow === 'review') {
    const entry = entries[reviewIdx];
    if (!entry) {
      setFlow('menu');
      return null;
    }

    return (
      <div className="fixed inset-0 z-[9980] bg-slate-950 overflow-y-auto" style={{ WebkitOverflowScrolling: "touch" }}>
      <div className="p-4 pb-40">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <button onClick={() => setFlow('menu')}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors">
                <ChevronLeft size={20} />
              </button>
              <h2 className="text-lg font-bold text-white">
                Review -- {reviewIdx + 1} of {entries.length}
              </h2>
            </div>
            <button
              onClick={onFinish}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 transition-all hover:scale-105"
            >
              <Check size={14} /> Finish
            </button>
          </div>

          {/* Entry title */}
          {entry.title && (
            <div className="bg-slate-900 rounded-xl border border-slate-800 px-4 py-3 mb-3">
              <h3 className="text-base font-bold text-white">{entry.title}</h3>
            </div>
          )}

          {/* Entry images */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 mb-4">
            {entry.images.length === 1 ? (
              <img src={entry.images[0]} alt="Roof condition" className="w-full rounded-lg max-h-[50vh] object-contain bg-black" />
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {entry.images.map((img, i) => (
                  <img key={i} src={img} alt={`Roof ${i + 1}`} className="w-full aspect-square object-cover rounded-lg" />
                ))}
              </div>
            )}
          </div>

          {/* Description */}
          {entry.description && (
            <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 mb-4">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Description</label>
              <p className="text-sm text-slate-300 whitespace-pre-wrap">{entry.description}</p>
            </div>
          )}

          {/* Navigation + actions */}
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setReviewIdx(Math.max(0, reviewIdx - 1))}
              disabled={reviewIdx === 0}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-slate-800 text-slate-300 hover:text-white disabled:text-slate-700 disabled:bg-slate-900 transition-colors flex items-center gap-1"
            >
              <ChevronLeft size={16} /> Prev
            </button>

            <div className="flex gap-2">
              <button onClick={() => handleEditEntry(reviewIdx)}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-blue-400 hover:text-blue-300 border border-slate-700 transition-colors">
                Edit
              </button>
              <button onClick={() => handleDeleteEntry(reviewIdx)}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-red-400 hover:text-red-300 border border-slate-700 transition-colors flex items-center gap-1">
                <Trash2 size={12} /> Delete
              </button>
            </div>

            <button
              onClick={() => setReviewIdx(Math.min(entries.length - 1, reviewIdx + 1))}
              disabled={reviewIdx >= entries.length - 1}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-slate-800 text-slate-300 hover:text-white disabled:text-slate-700 disabled:bg-slate-900 transition-colors flex items-center gap-1"
            >
              Next <ChevronRight size={16} />
            </button>
          </div>

          {/* Add more button */}
          <button
            onClick={() => setFlow('menu')}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white px-4 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all"
          >
            <Plus size={16} /> Add More Photos
          </button>
        </div>
      </div>
      </div>
    );
  }

  return null;
};

export default RoofConditionCapture;