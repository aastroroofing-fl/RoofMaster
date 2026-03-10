import React, { useState, useEffect, useCallback } from 'react';
import {
  AppState, ReportData, RoofFacet, RoofEdge, CustomerInfo,
  RoofFeature, ProductDefinition, FacetType, Photo,
  ServiceType, RepairMaterial, RepairData, RoofConditionEntry
} from './types';
import { analyzeRoofImage } from './services/geminiService';
import { calculatePolygonAreaPixels, getPitchMultiplier, calculateRoofComplexity } from './utils';
import RoofCanvas from './components/RoofCanvas';
import { ReportView } from './components/ReportView';
import CustomerForm from './components/CustomerForm';
import SatelliteView from './components/SatelliteView';
import PhotoManager from './components/PhotoManager';
import PricingAdmin from './components/PricingAdmin';
import RepairProposal from './components/RepairProposal';
import RoofConditionCapture from './components/RoofConditionCapture';
import { loadPricing, RoofPricingConfig, MaterialPriceConfig } from './pricingConfig';
import {
  Upload, Map as MapIcon, Camera, Image as ImageIcon, X, Settings,
  FolderOpen, Plus, Trash2, Clock, CheckCircle2, ChevronRight,
  Home, MapPin, Search, User, Layers, Ruler, FileText, AlertCircle,
  Building2, LogOut
} from 'lucide-react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { collection, doc, setDoc, getDocs, deleteDoc, query, orderBy } from 'firebase/firestore';
import { auth, db } from './firebase';
import { uploadImage, deleteProjectImages } from './services/storageService';
import LoginScreen from './components/LoginScreen';

// -----------------------------------------------------------------------------
// TYPES
// -----------------------------------------------------------------------------
interface SavedProject {
  id: string;
  createdAt: number;
  updatedAt: number;
  maxStage: number;           // furthest stage reached (1-4 replacement, 1-3 repair)
  serviceType: ServiceType;
  customerInfo: CustomerInfo | null;
  imageSrc: string | null;
  initialScale: number | null;
  reportData: ReportData | null;
  photos: Photo[];
  repairData: RepairData | null;
  conditionEntries: RoofConditionEntry[];
}

// -----------------------------------------------------------------------------
// PERSISTENCE
// -----------------------------------------------------------------------------
const PROJ_KEY   = 'roofmaster_projects_v2';
const ACTIVE_KEY = 'roofmaster_active_v2';

const loadProjectsFromFirestore = async (uid: string): Promise<SavedProject[]> => {
  try {
    const q = query(collection(db, 'users', uid, 'projects'), orderBy('updatedAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => d.data() as SavedProject);
  } catch (e) {
    console.error('Error loading from Firestore:', e);
    // Fallback to localStorage
    try {
      return JSON.parse(localStorage.getItem(PROJ_KEY) || '[]');
    } catch {
      return [];
    }
  }
};

const uploadProjectImages = async (uid: string, projectId: string, proj: SavedProject): Promise<SavedProject> => {
  const updatedProj = { ...proj };
  
  // 1. Handle imageSrc (satellite/upload)
  if (updatedProj.imageSrc && updatedProj.imageSrc.startsWith('data:')) {
    try {
      updatedProj.imageSrc = await uploadImage(uid, projectId, `main_roof_${Date.now()}.png`, updatedProj.imageSrc);
    } catch (e) {
      console.warn('Failed to upload main image, keeping base64');
    }
  }
  
  // 2. Handle conditionEntries images
  if (updatedProj.conditionEntries && updatedProj.conditionEntries.length > 0) {
    const updatedEntries = await Promise.all(updatedProj.conditionEntries.map(async (entry, entryIdx) => {
      if (!entry.images || entry.images.length === 0) return entry;
      
      const updatedImages = await Promise.all(entry.images.map(async (img, imgIdx) => {
        if (img.startsWith('data:')) {
          try {
            return await uploadImage(uid, projectId, `condition_${entryIdx}_${imgIdx}_${Date.now()}.png`, img);
          } catch (e) {
            console.warn(`Failed to upload condition image ${entryIdx}_${imgIdx}, keeping base64`);
            return img;
          }
        }
        return img;
      }));
      
      return { ...entry, images: updatedImages };
    }));
    updatedProj.conditionEntries = updatedEntries;
  }
  
  return updatedProj;
};

const persistProjectToFirestore = async (uid: string, proj: SavedProject) => {
  try {
    // Upload images to Storage first
    const storable = await uploadProjectImages(uid, proj.id, proj);
    
    // Save to Firestore
    await setDoc(doc(db, 'users', uid, 'projects', proj.id), storable);
    
    // Also update localStorage cache
    try {
      const local = JSON.parse(localStorage.getItem(PROJ_KEY) || '[]');
      const idx = local.findIndex((p: any) => p.id === proj.id);
      if (idx >= 0) {
        local[idx] = storable;
      } else {
        local.unshift(storable);
      }
      localStorage.setItem(PROJ_KEY, JSON.stringify(local.slice(0, 50))); // Keep last 50
    } catch (e) {
      console.warn('localStorage cache update failed');
    }
  } catch (e) {
    console.error('Error persisting to Firestore:', e);
  }
};

const deleteProjectFromFirestore = async (uid: string, projectId: string) => {
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId));
    // Also delete images from Storage
    await deleteProjectImages(uid, projectId);
    // Also update localStorage cache
    try {
      const local = JSON.parse(localStorage.getItem(PROJ_KEY) || '[]');
      const next = local.filter((p: any) => p.id !== projectId);
      localStorage.setItem(PROJ_KEY, JSON.stringify(next));
    } catch {}
  } catch (e) {
    console.error('Error deleting from Firestore:', e);
  }
};

const newProject = (): SavedProject => ({
  id: `p_${Date.now()}_${Math.random().toString(36).slice(2,6)}`,
  createdAt: Date.now(), updatedAt: Date.now(), maxStage: 1,
  serviceType: 'replacement',
  customerInfo: null, imageSrc: null, initialScale: null,
  reportData: null, photos: [], repairData: null, conditionEntries: [],
});

// -----------------------------------------------------------------------------
// STAGE CONFIG
// -----------------------------------------------------------------------------
const REPLACEMENT_STAGES = [
  { num: 1, label: 'Details',  icon: User      },
  { num: 2, label: 'Image',    icon: Camera    },
  { num: 3, label: 'Measure',  icon: Ruler     },
  { num: 4, label: 'Report',   icon: FileText  },
];

const REPAIR_STAGES = [
  { num: 1, label: 'Details',   icon: User       },
  { num: 2, label: 'Estimate',  icon: Layers     },
  { num: 3, label: 'Proposal',  icon: FileText   },
];

const getStages = (st: ServiceType) => st === 'repair' ? REPAIR_STAGES : REPLACEMENT_STAGES;

// Map AppState -> stage number
const appStateToStage = (s: AppState, st: ServiceType = 'replacement'): number => {
  if (s === AppState.CUSTOMER_FORM || s === AppState.SERVICE_SELECT) return 1;
  if (st === 'repair') {
    if (s === AppState.REPAIR_ESTIMATE) return 2;
    if (s === AppState.REPAIR_REPORT) return 3;
    return 1;
  }
  if (s === AppState.UPLOAD_METHOD || s === AppState.SATELLITE) return 2;
  if (s === AppState.MEASURE) return 3;
  if (s === AppState.REPORT) return 4;
  return 1;
};

// Map stage number -> AppState to navigate to
const stageToAppState = (n: number, project: SavedProject): AppState => {
  if (n === 1) return AppState.CUSTOMER_FORM;
  if (project.serviceType === 'repair') {
    if (n === 2) return AppState.REPAIR_ESTIMATE;
    if (n === 3) return project.repairData ? AppState.REPAIR_REPORT : AppState.REPAIR_ESTIMATE;
    return AppState.CUSTOMER_FORM;
  }
  if (n === 2) return AppState.UPLOAD_METHOD;
  if (n === 3) return project.imageSrc ? AppState.MEASURE : AppState.UPLOAD_METHOD;
  if (n === 4) return project.reportData ? AppState.REPORT : AppState.MEASURE;
  return AppState.CUSTOMER_FORM;
};

// -----------------------------------------------------------------------------
// DEFAULT PRODUCTS
// -----------------------------------------------------------------------------
const DEFAULT_PRODUCTS: ProductDefinition[] = [
  { id: '1', name: 'Architectural Shingles', category: 'Shingle', coverage: 33.3, unit: 'Bundle', price: 35.00 },
  { id: '2', name: '3-Tab Shingles',          category: 'Shingle', coverage: 33.3, unit: 'Bundle', price: 28.50 },
  { id: '3', name: 'Synthetic Underlayment',  category: 'Accessory', coverage: 1000, unit: 'Roll', price: 120.00 },
  { id: '4', name: 'Ice & Water Shield',      category: 'Accessory', coverage: 200, unit: 'Roll', price: 65.00 },
  { id: '5', name: 'Ridge Cap',               category: 'Shingle', coverage: 20, unit: 'Bundle', price: 45.00 },
  { id: '6', name: "Drip Edge (10')",         category: 'Accessory', coverage: 0, unit: 'Piece', price: 8.50 },
  { id: '7', name: 'Roofing Nails',           category: 'Accessory', coverage: 1500, unit: 'Box', price: 35.00 },
  { id: '8', name: 'Installation Labor',      category: 'Labor', coverage: 100, unit: 'Square', price: 85.00 },
  { id: '9', name: 'Mod Bit Cap Sheet',       category: 'Flat', coverage: 100, unit: 'Roll', price: 110.00 },
  { id: '10', name: 'ISO Board 2"',           category: 'Flat', coverage: 32, unit: 'Sheet', price: 45.00 },
  { id: '11', name: 'Type IV Hot Asphalt',    category: 'Flat', coverage: 0, unit: 'Keg', price: 65.00 },
  { id: '12', name: 'Propane',                category: 'Accessory', coverage: 0, unit: 'Tank', price: 30.00 },
  { id: '13', name: 'Mop Yarn and Staples',   category: 'Accessory', coverage: 0, unit: 'Set', price: 45.00 },
  { id: '14', name: '4" Cotton Membrane',     category: 'Flat', coverage: 150, unit: 'Roll', price: 25.00 },
  { id: '15', name: 'Smart Flashing',         category: 'Flat', coverage: 50, unit: 'Pail', price: 250.00 },
  { id: '16', name: '6" White PolyFleece',    category: 'Flat', coverage: 150, unit: 'Roll', price: 45.00 },
  { id: '17', name: 'Lead Drive Pins',        category: 'Accessory', coverage: 0, unit: 'Box', price: 85.00 },
  { id: '18', name: 'Asphalt Primer',         category: 'Flat', coverage: 0, unit: 'Pail', price: 45.00 },
];

// -----------------------------------------------------------------------------
// PROJECT GALLERY COMPONENT
// -----------------------------------------------------------------------------
const ProjectGallery: React.FC<{
  projects: SavedProject[];
  activeId: string | null;
  onOpen: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onAdmin: () => void;
}> = ({ projects, activeId, onOpen, onNew, onDelete, onAdmin }) => {
  const [search, setSearch] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const sorted = [...projects]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .filter(p => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        p.customerInfo?.name?.toLowerCase().includes(q) ||
        p.customerInfo?.address?.toLowerCase().includes(q)
      );
    });

  const stageColors: Record<number, string> = {
    1: 'bg-slate-700 text-slate-300',
    2: 'bg-blue-900/60 text-blue-300',
    3: 'bg-amber-900/60 text-amber-300',
    4: 'bg-emerald-900/60 text-emerald-300',
  };
  const replacementLabels: Record<number, string> = {
    1: 'Details', 2: 'Image', 3: 'Measuring', 4: 'Complete',
  };
  const repairLabels: Record<number, string> = {
    1: 'Details', 2: 'Estimate', 3: 'Complete',
  };
  const getLabel = (proj: SavedProject) => {
    const labels = (proj.serviceType || 'replacement') === 'repair' ? repairLabels : replacementLabels;
    return labels[proj.maxStage] || 'Details';
  };
  const getMaxStages = (proj: SavedProject) => (proj.serviceType || 'replacement') === 'repair' ? 3 : 4;
  const isComplete = (proj: SavedProject) => proj.maxStage >= getMaxStages(proj);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">

      {/* Header */}
      <div className="bg-slate-900/80 backdrop-blur border-b border-slate-800 px-6 py-5 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600/20 border border-blue-500/30 rounded-xl flex items-center justify-center">
              <Building2 size={20} className="text-blue-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">RoofMaster</h1>
              <p className="text-[11px] text-slate-500">Aastro Roofing . Project Gallery</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => signOut(auth)}
              className="w-9 h-9 flex items-center justify-center bg-slate-800 hover:bg-red-900/40 border border-slate-700 hover:border-red-900/50 rounded-xl text-slate-400 hover:text-red-400 transition-all"
              title="Logout"
            >
              <LogOut size={16} />
            </button>
            <button
              onClick={onAdmin}
              className="w-9 h-9 flex items-center justify-center bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-500 rounded-xl text-slate-400 hover:text-white transition-all"
              title="Pricing & Admin Settings"
            >
              <Settings size={16} />
            </button>
            <button
              onClick={onNew}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition-all hover:scale-105 active:scale-95 shadow-lg shadow-blue-900/30"
            >
              <Plus size={16} /> New Project
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 max-w-5xl mx-auto w-full px-6 py-6">

        {/* Search bar */}
        {projects.length > 3 && (
          <div className="relative mb-6 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            <input
              type="text" placeholder="Search by name or address..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-8 pr-4 py-2.5 text-sm bg-slate-800 border border-slate-700 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
        )}

        {/* Empty state */}
        {projects.length === 0 && (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <div className="w-24 h-24 bg-slate-900 border border-slate-800 rounded-3xl flex items-center justify-center mb-6">
              <Home size={40} className="text-slate-700" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">No projects yet</h2>
            <p className="text-slate-500 text-sm mb-8 max-w-xs">
              Create your first roofing project to start building proposals with measurements and material lists.
            </p>
            <button
              onClick={onNew}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold transition-all hover:scale-105 shadow-lg shadow-blue-900/30"
            >
              <Plus size={18} /> Create First Project
            </button>
          </div>
        )}

        {/* No search results */}
        {projects.length > 0 && sorted.length === 0 && (
          <div className="text-center py-16 text-slate-600">
            <Search size={32} className="mx-auto mb-3 opacity-40" />
            <p>No projects match "{search}"</p>
          </div>
        )}

        {/* Project grid */}
        {sorted.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sorted.map(proj => {
              const isActive = proj.id === activeId;
              return (
                <div
                  key={proj.id}
                  onClick={() => onOpen(proj.id)}
                  className={`group relative bg-slate-900 border rounded-2xl overflow-hidden cursor-pointer transition-all hover:shadow-2xl hover:shadow-black/40 hover:-translate-y-0.5 ${
                    isActive ? 'border-blue-500/60 shadow-lg shadow-blue-900/20' : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="h-32 bg-slate-800 relative overflow-hidden">
                    {proj.imageSrc ? (
                      <img
                        src={proj.imageSrc} alt="Roof"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Home size={36} className="text-slate-700" />
                      </div>
                    )}
                    {/* Active badge */}
                    {isActive && (
                      <div className="absolute top-2 left-2 text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full">
                        Active
                      </div>
                    )}
                    {/* Stage badge */}
                    <div className={`absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${stageColors[proj.maxStage] || stageColors[1]}`}>
                      {isComplete(proj) ? '+ ' : ''}{getLabel(proj)}
                    </div>
                    {/* Service type badge */}
                    {(proj.serviceType || 'replacement') === 'repair' && (
                      <div className="absolute top-2 left-2 text-[10px] font-bold bg-orange-600 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                        Repair
                      </div>
                    )}
                    {/* Progress bar */}
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-700">
                      <div
                        className="h-full bg-blue-500 transition-all"
                        style={{ width: `${(proj.maxStage / getMaxStages(proj)) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Info */}
                  <div className="p-4">
                    <h3 className="font-bold text-white text-sm truncate mb-0.5">
                      {proj.customerInfo?.name || <span className="text-slate-500 italic font-normal">Unnamed project</span>}
                    </h3>
                    {proj.customerInfo?.address ? (
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate mb-3">
                        <MapPin size={9} className="flex-none" />
                        {proj.customerInfo.address}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-700 mb-3 italic">No address yet</p>
                    )}

                    {/* Stage progress dots */}
                    <div className="flex items-center gap-1.5">
                      {getStages(proj.serviceType || 'replacement').map(s => (
                        <div
                          key={s.num}
                          className={`flex-1 h-1 rounded-full transition-colors ${
                            proj.maxStage >= s.num ? 'bg-blue-500' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[10px] text-slate-600 flex items-center gap-1">
                        <Clock size={9} />
                        {new Date(proj.updatedAt).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' })}
                      </span>
                      <ChevronRight size={14} className="text-slate-600 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>

                  {/* Delete button */}
                  <button
                    onClick={e => { e.stopPropagation(); setDeleteConfirm(proj.id); }}
                    className="absolute top-9 left-2 w-6 h-6 rounded-lg bg-black/70 backdrop-blur text-slate-400 hover:text-rose-400 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Delete project"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete confirmation modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="w-12 h-12 bg-rose-500/15 rounded-xl flex items-center justify-center mb-4">
              <Trash2 size={22} className="text-rose-400" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Delete project?</h3>
            <p className="text-sm text-slate-400 mb-6">
              All project data including measurements, photos, and reports will be permanently removed.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-600 text-slate-300 hover:text-white text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => { onDelete(deleteConfirm); setDeleteConfirm(null); }}
                className="flex-1 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// -----------------------------------------------------------------------------
// STAGE NAV BAR COMPONENT
// -----------------------------------------------------------------------------
const StageNavBar: React.FC<{
  currentStage: number;
  maxStage: number;
  projectName: string | null;
  stages: typeof REPLACEMENT_STAGES;
  onStageClick: (n: number) => void;
  onGallery: () => void;
}> = ({ currentStage, maxStage, projectName, stages, onStageClick, onGallery }) => (
  <div className="fixed bottom-0 left-0 right-0 z-[9990] bg-slate-900/95 backdrop-blur-xl border-t border-slate-800">
    <div className="max-w-xl mx-auto px-3 pt-2 pb-3">

      {/* Project name strip */}
      {projectName && (
        <p className="text-center text-[9px] text-slate-600 mb-1.5 truncate px-6">{projectName}</p>
      )}

      <div className="flex items-center gap-1">
        {/* Gallery icon */}
        <button
          onClick={onGallery}
          className="flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-all flex-none"
          title="Project Gallery"
        >
          <FolderOpen size={19} />
          <span className="text-[9px] font-medium">Gallery</span>
        </button>

        <div className="w-px h-8 bg-slate-800 mx-1 flex-none" />

        {/* Stage buttons with connectors */}
        <div className="flex items-center flex-1 gap-0">
          {stages.map((stage, idx) => {
            const Icon = stage.icon;
            const isActive   = currentStage === stage.num;
            const isComplete = maxStage > stage.num;
            const isUnlocked = stage.num <= maxStage;

            return (
              <React.Fragment key={stage.num}>
                {/* Connector line before this stage */}
                {idx > 0 && (
                  <div className={`flex-1 h-px transition-colors ${
                    maxStage >= stage.num ? 'bg-blue-500/40' : 'bg-slate-800'
                  }`} />
                )}

                <button
                  onClick={() => isUnlocked && onStageClick(stage.num)}
                  disabled={!isUnlocked}
                  className={`relative flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-all flex-none ${
                    isActive
                      ? 'text-blue-400 bg-blue-500/10'
                      : isComplete
                      ? 'text-emerald-400 hover:bg-emerald-500/10 cursor-pointer'
                      : isUnlocked
                      ? 'text-slate-400 hover:bg-slate-800 cursor-pointer'
                      : 'text-slate-700 cursor-not-allowed'
                  }`}
                >
                  {/* Icon with complete checkmark overlay */}
                  <div className="relative">
                    <Icon size={17} />
                    {isComplete && (
                      <div className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-emerald-500 rounded-full flex items-center justify-center border border-slate-900">
                        <CheckCircle2 size={9} className="text-white" />
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] font-semibold whitespace-nowrap">
                    {stage.num}. {stage.label}
                  </span>
                  {/* Active indicator dot */}
                  {isActive && (
                    <div className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-blue-400 rounded-full" />
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  </div>
);

// -----------------------------------------------------------------------------
// MAIN APP
// -----------------------------------------------------------------------------
const App: React.FC = () => {

  // -- Auth state -------------------------------------------------------------
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // -- Project state ----------------------------------------------------------
  const [projects, setProjects]   = useState<SavedProject[]>([]);
  const [activeId, setActiveId]   = useState<string | null>(() => localStorage.getItem(ACTIVE_KEY));
  // Always start in gallery -- the mount useEffect will switch to project view if one is loaded
  const [showGallery, setShowGallery] = useState(true);

  // Load projects from Firestore when user logs in
  useEffect(() => {
    if (currentUser) {
      loadProjectsFromFirestore(currentUser.uid).then(setProjects);
    } else {
      setProjects([]);
    }
  }, [currentUser]);

  // -- Active project (read from projects list) -------------------------------
  const activeProject = projects.find(p => p.id === activeId) ?? null;

  // -- Per-project working RAM state ------------------------------------------
  const [appState, setAppState]           = useState<AppState>(AppState.CUSTOMER_FORM);
  const [prevState, setPrevState]         = useState<AppState>(AppState.CUSTOMER_FORM);
  const [customerInfo, setCustomerInfo]   = useState<CustomerInfo | null>(null);
  const [imageSrc, setImageSrc]           = useState<string | null>(null);
  const [initialScale, setInitialScale]   = useState<number | null>(null);
  const [reportData, setReportData]       = useState<ReportData | null>(null);
  const [photos, setPhotos]               = useState<Photo[]>([]);
  const [isAnalyzing, setIsAnalyzing]     = useState(false);
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const [products, setProducts]           = useState<ProductDefinition[]>(DEFAULT_PRODUCTS);
  const [serviceType, setServiceType]     = useState<ServiceType>('replacement');
  const [repairData, setRepairData]       = useState<RepairData | null>(null);
  const [conditionEntries, setConditionEntries] = useState<RoofConditionEntry[]>([]);

  // -- Admin / pricing --------------------------------------------------------
  const [showAdmin, setShowAdmin] = useState(false);
  const [pricing, setPricing]     = useState<RoofPricingConfig[]>(() => loadPricing());

  // -- Derived ----------------------------------------------------------------
  const currentStage = appStateToStage(appState, serviceType);
  const maxStage     = activeProject?.maxStage ?? 1;
  const activeStages = getStages(serviceType);

  // -- Persist RAM -> project record ------------------------------------------
  // Only called explicitly -- never fires automatically on mount with blank state
  const persist = useCallback((extras: Partial<SavedProject> = {}) => {
    if (!activeId || !currentUser) return;
    setProjects(prev => {
      const next = prev.map(p => {
        if (p.id !== activeId) return p;
        const newMax = Math.max(p.maxStage, currentStage, extras.maxStage ?? 0);
        const updated = { ...p, ...extras, maxStage: newMax, updatedAt: Date.now() };
        persistProjectToFirestore(currentUser.uid, updated);
        return updated;
      });
      return next;
    });
  }, [activeId, currentUser, currentStage]);

  // -- Load project into RAM --------------------------------------------------
  const loadProject = useCallback((proj: SavedProject) => {
    setCustomerInfo(proj.customerInfo);
    setImageSrc(proj.imageSrc);
    setInitialScale(proj.initialScale);
    setReportData(proj.reportData);
    setPhotos(proj.photos);
    setServiceType(proj.serviceType || 'replacement');
    setRepairData(proj.repairData || null);
    setConditionEntries(proj.conditionEntries || []);
    setAppState(stageToAppState(proj.maxStage, proj));
  }, []);

  // Restore active project once projects are loaded
  useEffect(() => {
    if (projects.length > 0 && activeId && showGallery) {
      const proj = projects.find(p => p.id === activeId);
      if (proj) {
        loadProject(proj);
        setShowGallery(false);
      }
    }
  }, [projects, activeId, showGallery, loadProject]);

  // Persist whenever real project data changes (guarded: won't fire if all null)
  useEffect(() => {
    if (!activeId) return;
    if (customerInfo === null && imageSrc === null && reportData === null && repairData === null && conditionEntries.length === 0) return;
    persist({ customerInfo, imageSrc, initialScale, reportData, photos, serviceType, repairData, conditionEntries });
  }, [customerInfo, imageSrc, reportData, photos, currentStage, serviceType, repairData, conditionEntries, persist]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginScreen onLogin={(user) => setCurrentUser(user)} />;
  }

  // -- Gallery actions --------------------------------------------------------
  const handleNewProject = useCallback(() => {
    if (!currentUser) return;
    const proj = newProject();
    setProjects(prev => [proj, ...prev]);
    persistProjectToFirestore(currentUser.uid, proj);
    setActiveId(proj.id);
    localStorage.setItem(ACTIVE_KEY, proj.id);
    setCustomerInfo(null); setImageSrc(null); setInitialScale(null);
    setReportData(null); setPhotos([]); setServiceType('replacement'); setRepairData(null); setConditionEntries([]);
    setAppState(AppState.CUSTOMER_FORM);
    setShowGallery(false);
  }, [currentUser]);

  const handleOpenProject = useCallback((id: string) => {
    const proj = projects.find(p => p.id === id);
    if (!proj) return;
    setActiveId(id);
    localStorage.setItem(ACTIVE_KEY, id);
    loadProject(proj);
    setShowGallery(false);
  }, [projects, loadProject]);

  const handleDeleteProject = useCallback((id: string) => {
    if (!currentUser) return;
    setProjects(prev => prev.filter(p => p.id !== id));
    deleteProjectFromFirestore(currentUser.uid, id);
    if (activeId === id) {
      setActiveId(null); localStorage.removeItem(ACTIVE_KEY);
      setCustomerInfo(null); setImageSrc(null); setReportData(null); setPhotos([]);
      setShowGallery(true);
    }
  }, [activeId, currentUser]);

  // -- Stage nav click --------------------------------------------------------
  const handleStageClick = (stageNum: number) => {
    if (!activeProject) return;
    setAppState(stageToAppState(stageNum, {
      ...activeProject, customerInfo, imageSrc, initialScale, reportData, photos, serviceType, repairData
    }));
  };

  // -- App navigation (original logic preserved) ------------------------------
  const navigateTo = (s: AppState) => {
    if (s === AppState.PHOTOS && appState !== AppState.PHOTOS) setPrevState(appState);
    setAppState(s);
  };

  const navigateBack = () => {
    if (appState === AppState.PHOTOS)          { setAppState(prevState); return; }
    if (appState === AppState.SERVICE_SELECT)   { setAppState(AppState.CUSTOMER_FORM); return; }
    if (appState === AppState.ROOF_CONDITION)   { setAppState(AppState.SERVICE_SELECT); return; }
    if (appState === AppState.UPLOAD_METHOD)    { setAppState(AppState.ROOF_CONDITION); return; }
    if (appState === AppState.SATELLITE)        { setAppState(AppState.UPLOAD_METHOD); return; }
    if (appState === AppState.MEASURE)          { setAppState(AppState.UPLOAD_METHOD); return; }
    if (appState === AppState.REPORT)           { setAppState(AppState.MEASURE); return; }
    if (appState === AppState.REPAIR_ESTIMATE)  { setAppState(AppState.ROOF_CONDITION); return; }
    if (appState === AppState.REPAIR_REPORT)    { setAppState(AppState.REPAIR_ESTIMATE); return; }
    setShowGallery(true);
  };

  // -- Workflow handlers (original logic preserved) ---------------------------
  const handleCustomerInfoComplete = (info: CustomerInfo) => {
    setCustomerInfo(info);
    navigateTo(AppState.SERVICE_SELECT);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async ev => {
      if (ev.target?.result) {
        const base64 = ev.target.result as string;
        setImageSrc(base64);
        setInitialScale(null);
        setReportData(null);
        navigateTo(AppState.MEASURE);

        // Upload to Storage in background
        if (currentUser && activeId) {
          try {
            const url = await uploadImage(currentUser.uid, activeId, `main_roof_${Date.now()}.png`, base64);
            setImageSrc(url);
          } catch (e) {
            console.warn('Background upload failed, keeping base64');
          }
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSatelliteCapture = async (img: string, scale?: number) => {
    setImageSrc(img);
    setInitialScale(scale ?? null);
    setReportData(null);
    navigateTo(AppState.MEASURE);

    // Upload to Storage in background
    if (currentUser && activeId) {
      try {
        const url = await uploadImage(currentUser.uid, activeId, `main_roof_${Date.now()}.png`, img);
        setImageSrc(url);
      } catch (e) {
        console.warn('Background upload failed, keeping base64');
      }
    }
  };

  const handleSelectFromPhotos = (photo: Photo) => {
    setImageSrc(photo.url);
    setInitialScale(null);
    setReportData(null);
    navigateTo(AppState.MEASURE);
    setShowPhotoPicker(false);
  };

  const handleMeasurementComplete = async (
    facets: RoofFacet[], edges: RoofEdge[], features: RoofFeature[],
    scale: number, dimensions: { width: number; height: number }
  ) => {
    if (!imageSrc || !customerInfo) return;
    setIsAnalyzing(true);
    try {
      let flatArea = 0, pitchedArea = 0;
      facets.forEach(f => {
        const sqFt = calculatePolygonAreaPixels(f.points) / (scale * scale);
        if (f.type === FacetType.FLAT || f.pitch === 0) flatArea += sqFt;
        else pitchedArea += sqFt * getPitchMultiplier(f.pitch);
      });
      const wasteFactor = calculateRoofComplexity(facets, edges, scale);
      const analysis    = await analyzeRoofImage(imageSrc);
      const data: ReportData = {
        customer: customerInfo, facets, edges, features, scale,
        totalArea: flatArea, totalAreaPitch: pitchedArea,
        suggestedWasteFactor: wasteFactor,
        image: imageSrc, imageWidth: dimensions.width, imageHeight: dimensions.height, analysis,
      };
      setReportData(data);
      persist({ reportData: data, maxStage: 4 });
      navigateTo(AppState.REPORT);
    } catch (err) {
      console.error('Report generation failed', err);
      alert('Failed to analyze image. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    handleNewProject();
  };

  const handleSaveReport = () => {
    persist({ reportData, maxStage: 4 });
    // Toast
    const toast = document.createElement('div');
    toast.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);background:#059669;color:white;font-size:13px;font-weight:600;padding:8px 16px;border-radius:10px;z-index:99999;box-shadow:0 4px 20px rgba(0,0,0,0.4);transition:opacity .3s';
    toast.textContent = 'Report saved successfully';
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 2200);
  };

  const handleUpdatePhoto = (updated: Photo) =>
    setPhotos(prev => prev.map(p => p.id === updated.id ? updated : p));

  // -- Fullscreen states (hide nav bar -- canvas/satellite need full space) -----
  const isFullscreen = appState === AppState.MEASURE || appState === AppState.SATELLITE;
  const isPhotos     = appState === AppState.PHOTOS;
  const isRepairEst  = appState === AppState.REPAIR_ESTIMATE;
  const isRoofCond   = appState === AppState.ROOF_CONDITION;

  // -- Render content ---------------------------------------------------------
  const renderContent = () => {
    switch (appState) {
      case AppState.CUSTOMER_FORM:
        return <CustomerForm onComplete={handleCustomerInfoComplete} />;

      case AppState.SERVICE_SELECT:
        return (
          <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 pb-28 text-center">
            <div className="max-w-2xl w-full">
              <h1 className="text-3xl font-bold text-white mb-2">Service Type</h1>
              <p className="text-slate-400 text-base mb-10">What type of job is this?</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Roof Replacement */}
                <button
                  onClick={() => { setServiceType('replacement'); persist({ serviceType: 'replacement' }); navigateTo(AppState.ROOF_CONDITION); }}
                  className="group bg-slate-900 p-8 rounded-2xl border-2 border-slate-800 hover:border-blue-500 transition-all flex flex-col items-center text-center"
                >
                  <div className="w-16 h-16 bg-blue-900/30 rounded-xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                    <Layers className="w-8 h-8 text-blue-400" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Roof Replacement</h3>
                  <p className="text-slate-400 text-sm">Full roof replacement with satellite imagery, measurements, and detailed material lists</p>
                </button>

                {/* Roof Repair */}
                <button
                  onClick={() => { setServiceType('repair'); persist({ serviceType: 'repair' }); navigateTo(AppState.ROOF_CONDITION); }}
                  className="group bg-slate-900 p-8 rounded-2xl border-2 border-slate-800 hover:border-orange-500 transition-all flex flex-col items-center text-center"
                >
                  <div className="w-16 h-16 bg-orange-900/30 rounded-xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform text-3xl">
                    Repair -
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Roof Repair</h3>
                  <p className="text-slate-400 text-sm">Hourly repair service at $100/hr -- input hours and materials for a quick proposal</p>
                </button>
              </div>
            </div>
          </div>
        );

      case AppState.ROOF_CONDITION:
        return (
          <>
            {/* Service type toggle */}
            <div className="bg-slate-900 border-b border-slate-800 px-4 py-2.5 flex items-center justify-center gap-2">
              <span className="text-[11px] text-slate-500 mr-1">Service:</span>
              <button
                onClick={() => { setServiceType('replacement'); persist({ serviceType: 'replacement' }); }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${serviceType === 'replacement' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700'}`}
              >
                Replacement
              </button>
              <button
                onClick={() => { setServiceType('repair'); persist({ serviceType: 'repair' }); }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${serviceType === 'repair' ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700'}`}
              >
                Repair
              </button>
            </div>
            <RoofConditionCapture
              entries={conditionEntries}
              onUpdate={setConditionEntries}
              onFinish={() => {
                persist({ conditionEntries });
                navigateTo(serviceType === 'repair' ? AppState.REPAIR_ESTIMATE : AppState.UPLOAD_METHOD);
              }}
              customerName={customerInfo?.name || 'Customer'}
            />
          </>
        );

      case AppState.REPAIR_ESTIMATE: {
        const rd: RepairData = repairData ?? { hours: 1, hourlyRate: 100, materials: [], workDescription: '' };
        const updateRD = (patch: Partial<RepairData>) => {
          const updated = { ...rd, ...patch };
          setRepairData(updated);
        };
        const addMaterial = (name = '', unitPrice = 0, unit = 'Each') => {
          updateRD({ materials: [...rd.materials, { id: `rm_${Date.now()}_${Math.random().toString(36).slice(2,5)}`, name, quantity: 1, unit, unitPrice }] });
        };
        const removeMaterial = (id: string) => {
          updateRD({ materials: rd.materials.filter(m => m.id !== id) });
        };
        const updateMaterial = (id: string, field: keyof RepairMaterial, value: any) => {
          updateRD({ materials: rd.materials.map(m => m.id === id ? { ...m, [field]: value } : m) });
        };
        const laborTotal = rd.hours * rd.hourlyRate;
        const materialsTotal = rd.materials.reduce((sum, m) => sum + m.quantity * m.unitPrice, 0);
        const grandTotal = laborTotal + materialsTotal;

        // Flatten all pricing items for search
        const allDbItems: MaterialPriceConfig[] = pricing.flatMap(r => r.items);

        return (
          <>
            <style>{`
              .repair-page::-webkit-scrollbar { width: 8px; }
              .repair-page::-webkit-scrollbar-track { background: #0f172a; }
              .repair-page::-webkit-scrollbar-thumb { background: #475569; border-radius: 4px; min-height: 60px; }
              .repair-page::-webkit-scrollbar-thumb:hover { background: #64748b; }
              .repair-page::-webkit-scrollbar-thumb:active { background: #94a3b8; }
            `}</style>
            {/* Scrollable page with visible scrollbar */}
            <div className="repair-page h-screen overflow-y-auto overscroll-y-auto" style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'thin', scrollbarColor: '#475569 #0f172a' }}>
            <div className="max-w-3xl mx-auto px-4 pt-4 pb-52">

              {/* Header */}
              <div className="flex items-center gap-3 mb-4">
                <button onClick={navigateBack} className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800">
                  <ChevronRight size={20} className="rotate-180" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl font-bold text-white">Repair Estimate</h1>
                  <p className="text-slate-500 text-xs truncate">{customerInfo?.name} -- {customerInfo?.address}</p>
                </div>
              </div>

              {/* Work Description */}
              <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 mb-3">
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1.5">Description of Work</label>
                <textarea
                  value={rd.workDescription}
                  onChange={e => updateRD({ workDescription: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500 resize-y"
                  placeholder="Describe the repair work to be performed..."
                />
              </div>

              {/* Labor */}
              <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 mb-3">
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-2">Labor</label>
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <label className="block text-[10px] text-slate-500 mb-1">Hours</label>
                    <input type="number" min="0.5" step="0.5" value={rd.hours}
                      onChange={e => updateRD({ hours: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500 font-mono" />
                  </div>
                  <div className="text-slate-600 pb-2.5">x</div>
                  <div className="flex-1">
                    <label className="block text-[10px] text-slate-500 mb-1">Rate ($/hr)</label>
                    <input type="number" min="0" step="5" value={rd.hourlyRate}
                      onChange={e => updateRD({ hourlyRate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500 font-mono" />
                  </div>
                  <div className="text-slate-600 pb-2.5">=</div>
                  <div className="flex-1">
                    <label className="block text-[10px] text-slate-500 mb-1">Labor Total</label>
                    <div className="px-3 py-2 text-sm bg-emerald-900/20 border border-emerald-800/30 rounded-lg text-emerald-400 font-mono font-bold">
                      ${laborTotal.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Materials */}
              <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Materials</label>
                  <button onClick={() => addMaterial()} className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors">
                    <Plus size={13} /> Add Custom
                  </button>
                </div>

                {/* Search from pricing database */}
                <div className="mb-3">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search materials from database..."
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500"
                      onChange={e => {
                        const q = e.target.value.toLowerCase().trim();
                        const el = e.target.closest('.relative')?.querySelector('[data-results]') as HTMLElement;
                        if (el) el.style.display = q.length >= 2 ? 'block' : 'none';
                        if (el) {
                          const filtered = allDbItems.filter(i => i.name.toLowerCase().includes(q)).slice(0, 8);
                          el.innerHTML = filtered.length === 0 ? '<div class="px-3 py-2 text-xs text-slate-500 italic">No matches</div>' :
                            filtered.map(i => `<div class="px-3 py-2 text-xs text-slate-300 hover:bg-slate-700 cursor-pointer flex justify-between" data-name="${i.name}" data-price="${i.basePrice}" data-unit="${i.unit}"><span>${i.name}</span><span class="text-emerald-400 font-mono">$${i.basePrice.toFixed(2)}/${i.unit}</span></div>`).join('');
                        }
                      }}
                      onBlur={() => setTimeout(() => {
                        const el = document.querySelector('[data-results]') as HTMLElement;
                        if (el) el.style.display = 'none';
                      }, 200)}
                    />
                    <div data-results style={{display:'none'}} className="absolute z-50 left-0 right-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-lg max-h-48 overflow-y-auto shadow-xl"
                      onClick={(e: React.MouseEvent) => {
                        const t = (e.target as HTMLElement).closest('[data-name]') as HTMLElement;
                        if (t) {
                          addMaterial(t.dataset.name || '', parseFloat(t.dataset.price || '0'), t.dataset.unit || 'Each');
                          const input = (e.currentTarget as HTMLElement).closest('.relative')?.querySelector('input') as HTMLInputElement;
                          if (input) { input.value = ''; }
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }
                      }}
                    />
                  </div>
                </div>

                {rd.materials.length === 0 && (
                  <p className="text-slate-600 text-xs italic text-center py-3">Search above or tap "Add Custom" to add materials</p>
                )}

                {/* Material list - scrollable with visible scrollbar */}
                {rd.materials.length > 0 && (
                  <div>
                    <div className="space-y-2">
                      {rd.materials.map((m, idx) => (
                        <div key={m.id} className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-[10px] text-slate-600 font-bold w-5 flex-none">#{idx + 1}</span>
                            <input value={m.name} placeholder="Item name"
                              onChange={e => updateMaterial(m.id, 'name', e.target.value)}
                              className="flex-1 px-2 py-1.5 text-sm bg-slate-800 border border-slate-700 rounded text-white focus:outline-none focus:border-blue-500" />
                            <button onClick={() => removeMaterial(m.id)} className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-900/20 rounded transition-colors flex-none">
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <div className="flex items-center gap-2 ml-5">
                            <div className="w-16">
                              <input type="number" min="1" value={m.quantity}
                                onChange={e => updateMaterial(m.id, 'quantity', parseFloat(e.target.value) || 0)}
                                className="w-full px-2 py-1 text-xs bg-slate-800 border border-slate-700 rounded text-white text-center focus:outline-none focus:border-blue-500 font-mono" />
                              <div className="text-[9px] text-slate-600 text-center mt-0.5">Qty</div>
                            </div>
                            <div className="w-20">
                              <select value={m.unit} onChange={e => updateMaterial(m.id, 'unit', e.target.value)}
                                className="w-full px-1 py-1 text-xs bg-slate-800 border border-slate-700 rounded text-white focus:outline-none focus:border-blue-500">
                                {['Each', 'Pieces', 'Tubes', 'Rolls', 'Bundles', 'Sheets', 'Bags', 'Boxes', 'Sq Ft', 'Linear Ft', 'Gallons', 'Pails'].map(u => (
                                  <option key={u} value={u}>{u}</option>
                                ))}
                              </select>
                              <div className="text-[9px] text-slate-600 text-center mt-0.5">Unit</div>
                            </div>
                            <div className="w-20">
                              <input type="number" min="0" step="0.01" value={m.unitPrice}
                                onChange={e => updateMaterial(m.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                className="w-full px-2 py-1 text-xs bg-slate-800 border border-slate-700 rounded text-white text-right focus:outline-none focus:border-blue-500 font-mono" />
                              <div className="text-[9px] text-slate-600 text-center mt-0.5">$/Unit</div>
                            </div>
                            <div className="flex-1 text-right">
                              <div className="text-xs text-emerald-400 font-mono font-bold">${(m.quantity * m.unitPrice).toFixed(2)}</div>
                              <div className="text-[9px] text-slate-600 text-center mt-0.5">Total</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {rd.materials.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-slate-700 text-right">
                    <span className="text-[11px] text-slate-400 mr-2">Materials Subtotal:</span>
                    <span className="text-sm font-bold text-emerald-400 font-mono">${materialsTotal.toFixed(2)}</span>
                  </div>
                )}
              </div>
            </div>
            </div>

            {/* Fixed bottom bar */}
            <div className="fixed bottom-[72px] left-0 right-0 z-[9989] bg-slate-900/95 backdrop-blur-xl border-t border-slate-800 px-4 py-3">
              <div className="max-w-3xl mx-auto flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-bold">Estimated Total</div>
                  <div className="text-2xl font-black text-emerald-400 font-mono">${grandTotal.toFixed(2)}</div>
                  <div className="text-[10px] text-slate-600">
                    Labor ${laborTotal.toFixed(2)}{materialsTotal > 0 ? ` + Materials $${materialsTotal.toFixed(2)}` : ''}
                  </div>
                </div>
                <button
                  onClick={() => {
                    const finalRD: RepairData = { ...rd };
                    setRepairData(finalRD);
                    persist({ repairData: finalRD, serviceType: 'repair', maxStage: 3 });
                    navigateTo(AppState.REPAIR_REPORT);
                  }}
                  disabled={rd.hours <= 0}
                  className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white px-5 py-3 rounded-xl font-bold text-sm flex items-center gap-2 transition-all hover:scale-105 shadow-lg shadow-blue-900/30"
                >
                  <FileText size={16} /> Generate Proposal
                </button>
              </div>
            </div>
          </>
        );
      }

      case AppState.REPAIR_REPORT:
        return repairData && customerInfo ? (
          <RepairProposal
            customerInfo={customerInfo}
            repairData={repairData}
            conditionEntries={conditionEntries}
            onBack={() => navigateTo(AppState.REPAIR_ESTIMATE)}
          />
        ) : <div className="p-10 text-center text-slate-400">No repair data. Go back and fill in the estimate.</div>;

      case AppState.PHOTOS:
        return (
          <PhotoManager
            photos={photos}
            onAddPhoto={p => setPhotos(prev => [...prev, p])}
            onUpdatePhoto={handleUpdatePhoto}
            onDeletePhoto={id => setPhotos(prev => prev.filter(p => p.id !== id))}
            onBack={navigateBack}
          />
        );

      case AppState.UPLOAD_METHOD:
        return (
          <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 pb-28 text-center">
            <div className="max-w-3xl w-full">
              <h1 className="text-3xl font-bold text-white mb-2">Choose Image Source</h1>
              <p className="text-slate-400 text-base mb-10">How would you like to get the roof imagery?</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Upload */}
                <label className="group bg-slate-900 p-7 rounded-2xl border-2 border-slate-800 hover:border-blue-500 transition-all cursor-pointer flex flex-col items-center">
                  <div className="w-14 h-14 bg-blue-900/30 rounded-xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                    <Upload className="w-7 h-7 text-blue-400" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1.5">Upload Photo</h3>
                  <p className="text-slate-400 text-xs mb-5">Drone shot or blueprint (JPG, PNG)</p>
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                  <span className="text-blue-400 font-semibold text-xs group-hover:underline">Select File &rarr;</span>
                </label>

                {/* Satellite */}
                <button
                  onClick={() => navigateTo(AppState.SATELLITE)}
                  className="group bg-slate-900 p-7 rounded-2xl border-2 border-slate-800 hover:border-emerald-500 transition-all flex flex-col items-center text-center"
                >
                  <div className="w-14 h-14 bg-emerald-900/30 rounded-xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                    <MapIcon className="w-7 h-7 text-emerald-400" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1.5">Satellite Map</h3>
                  <p className="text-slate-400 text-xs mb-5">Search address and capture high-res imagery</p>
                  <span className="text-emerald-400 font-semibold text-xs group-hover:underline">Launch Map &rarr;</span>
                </button>

                {/* Project Photos */}
                <button
                  onClick={() => setShowPhotoPicker(true)}
                  disabled={photos.length === 0}
                  className={`group bg-slate-900 p-7 rounded-2xl border-2 border-slate-800 transition-all flex flex-col items-center text-center ${
                    photos.length === 0 ? 'opacity-40 cursor-not-allowed' : 'hover:border-indigo-500'
                  }`}
                >
                  <div className="w-14 h-14 bg-indigo-900/30 rounded-xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                    <ImageIcon className="w-7 h-7 text-indigo-400" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1.5">Project Photos</h3>
                  <p className="text-slate-400 text-xs mb-5">
                    {photos.length > 0 ? `${photos.length} photo${photos.length > 1 ? 's' : ''} available` : 'No photos added yet'}
                  </p>
                  <span className="text-indigo-400 font-semibold text-xs group-hover:underline">Open Gallery &rarr;</span>
                </button>
              </div>
            </div>
          </div>
        );

      case AppState.SATELLITE:
        return customerInfo ? (
          <SatelliteView
            initialAddress={customerInfo.address}
            onCapture={handleSatelliteCapture}
            onBack={navigateBack}
          />
        ) : null;

      case AppState.MEASURE:
        return imageSrc ? (
          <RoofCanvas
            imageSrc={imageSrc}
            onComplete={handleMeasurementComplete}
            isAnalyzing={isAnalyzing}
            onBack={navigateBack}
            initialScale={reportData?.scale || initialScale || undefined}
            initialFacets={reportData?.facets}
            initialEdges={reportData?.edges}
            initialFeatures={reportData?.features}
          />
        ) : null;

      case AppState.REPORT:
        return reportData ? (
          <ReportView
            data={reportData}
            conditionEntries={conditionEntries}
            onReset={handleReset}
            onBack={() => navigateTo(AppState.MEASURE)}
            onSave={handleSaveReport}
          />
        ) : null;

      default:
        return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-500">Loading...</div>;
    }
  };

  // -- Gallery view -----------------------------------------------------------
  if (showGallery) {
    return (
      <div className="min-h-screen bg-slate-950">
        <ProjectGallery
          projects={projects}
          activeId={activeId}
          onOpen={handleOpenProject}
          onNew={handleNewProject}
          onDelete={handleDeleteProject}
          onAdmin={() => setShowAdmin(true)}
        />
        {showAdmin && (
          <PricingAdmin
            pricing={pricing}
            onSave={u => { setPricing(u); setShowAdmin(false); }}
            onClose={() => setShowAdmin(false)}
          />
        )}
      </div>
    );
  }

  // -- Main project view ------------------------------------------------------
  return (
    <div className="min-h-screen bg-slate-950 text-white">

      {/* -- Gear / Admin button ----------------------------------------------- */}
      <button
        onClick={() => signOut(auth)}
        className="fixed top-4 right-14 z-[9997] w-9 h-9 flex items-center justify-center bg-slate-800/90 backdrop-blur border border-slate-700 hover:border-red-900/50 hover:bg-red-900/40 rounded-lg text-slate-400 hover:text-red-400 transition-all shadow-lg"
        title="Logout"
      >
        <LogOut size={16} />
      </button>
      <button
        onClick={() => setShowAdmin(true)}
        className="fixed top-4 right-4 z-[9997] w-9 h-9 flex items-center justify-center bg-slate-800/90 backdrop-blur border border-slate-700 hover:border-slate-500 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-all shadow-lg"
        title="Pricing Admin"
      >
        <Settings size={16} />
      </button>

      {showAdmin && (
        <PricingAdmin
          pricing={pricing}
          onSave={u => { setPricing(u); setShowAdmin(false); }}
          onClose={() => setShowAdmin(false)}
        />
      )}

      {/* -- Camera / Photos FAB (hidden in fullscreen & photos view) ---------- */}
      {!isFullscreen && !isPhotos && (
        <button
          onClick={() => navigateTo(AppState.PHOTOS)}
          className="fixed bottom-20 right-4 z-[9992] w-12 h-12 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full shadow-xl flex items-center justify-center transition-all hover:scale-110 active:scale-95"
          title="Project Photos"
        >
          <Camera size={20} />
          {photos.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-slate-900">
              {photos.length > 9 ? '9+' : photos.length}
            </span>
          )}
        </button>
      )}

      {/* -- Main content -- add bottom padding to clear the nav bar ------------ */}
      <div className={isFullscreen || isPhotos ? '' : (isRepairEst || isRoofCond) ? 'pb-[180px]' : 'pb-[96px]'}>
        {renderContent()}
      </div>

      {/* -- Stage nav bar (hidden in fullscreen & photos) --------------------- */}
      {!isFullscreen && !isPhotos && (
        <StageNavBar
          currentStage={currentStage}
          maxStage={Math.max(currentStage, maxStage)}
          projectName={customerInfo?.name ?? null}
          stages={activeStages}
          onStageClick={handleStageClick}
          onGallery={() => setShowGallery(true)}
        />
      )}

      {/* -- Photo picker modal ------------------------------------------------- */}
      {showPhotoPicker && (
        <div className="fixed inset-0 z-[10000] bg-black/90 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="bg-slate-900 rounded-2xl w-full max-w-4xl h-[80vh] flex flex-col border border-slate-700 shadow-2xl">
            <div className="p-4 border-b border-slate-700 flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Select a Photo to Measure</h3>
              <button onClick={() => setShowPhotoPicker(false)} className="p-2 hover:bg-slate-700 rounded-xl text-slate-400 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {photos.map(photo => (
                  <div
                    key={photo.id}
                    onClick={() => handleSelectFromPhotos(photo)}
                    className="group relative aspect-square bg-slate-800 rounded-xl overflow-hidden cursor-pointer border-2 border-transparent hover:border-indigo-500 transition-all"
                  >
                    <img src={photo.url} alt={photo.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent">
                      <p className="text-xs text-white truncate">{photo.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;