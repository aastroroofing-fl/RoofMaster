export interface Point {
  x: number;
  y: number;
}

export enum FacetType {
  SHINGLE = 'Shingle',
  METAL = 'Metal',
  FLAT = 'Flat',
  TILE = 'Tile',
}

export enum EdgeType {
  RIDGE = 'Ridge',
  HIP = 'Hip',
  VALLEY = 'Valley',
  EAVE = 'Eave',
  RAKE = 'Rake',
  TRANSITION = 'Transition',
  FLASHING_L = 'L-Flashing',
  FLASHING_WALL = 'Wall Flashing',
  DRIP_EDGE = 'Drip Edge',
  TERMINATION_BAR = 'Termination Bar',
  STUCCO_STOP = 'Stucco Stop',
  COPING = 'Coping',
  CLEAT = 'Cleat',
  WOOD_NAILER = 'Wood Nailer',
  GUTTER = 'Gutter',
}

export enum FeatureType {
  DRAIN = 'Drain',
  SCUPPER = 'Scupper',
}

export interface RoofFeature {
  id: string;
  point: Point;
  type: FeatureType;
}

export interface RoofFacet {
  id: string;
  points: Point[];
  type: FacetType;
  pitch: number; // e.g., 6 for 6/12
  label: string; 
}

export interface RoofEdge {
  id: string;
  points: Point[];
  type: EdgeType;
  wallHeight?: number; // Height in feet for Wall Flashing area calc
}

export enum AppState {
  CUSTOMER_FORM = 'CUSTOMER_FORM',
  SERVICE_SELECT = 'SERVICE_SELECT',
  ROOF_CONDITION = 'ROOF_CONDITION',
  UPLOAD_METHOD = 'UPLOAD_METHOD',
  SATELLITE = 'SATELLITE',
  MEASURE = 'MEASURE',
  REPORT = 'REPORT',
  PRODUCTS = 'PRODUCTS',
  PHOTOS = 'PHOTOS',
  REPAIR_ESTIMATE = 'REPAIR_ESTIMATE',
  REPAIR_REPORT = 'REPAIR_REPORT',
}

export type ServiceType = 'replacement' | 'repair';

export interface RoofConditionEntry {
  id: string;
  title: string;          // title for this entry (e.g. "North-facing slope")
  images: string[];       // base64 data URLs -- multiple images per entry
  description: string;    // optional description of condition
}

export interface RepairMaterial {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

export interface RepairData {
  hours: number;
  hourlyRate: number;
  materials: RepairMaterial[];
  workDescription: string;
}

export interface CustomerInfo {
  name: string;
  address: string;
  email: string;
  phone: string;
}

export interface RoofAnalysis {
  material: string;
  condition: string;
  pitchEstimate: string;
  summary: string;
}

export interface MaterialVariant {
  label: string;      // Display name shown in dropdown
  unitPrice: number;  // Price for this variant
  lfPerBundle?: number;   // Optional: linear feet per bundle (starter/ridge cap)
  bundlesPerSq?: number;  // Optional: bundles per square (shingles)
  rollsPerSq?: number;    // Optional: rolls per square (underlayment)
}

export interface MaterialItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category: 'Material' | 'Accessory' | 'Custom' | 'Labor';
  notes?: string;
  userDescription?: string;
  requiresDescription?: boolean;
  unitPrice?: number;
  subcontractorName?: string;
  markupPercentage?: number;
  variants?: MaterialVariant[];    // Available variants for this item
  selectedVariant?: string;        // Label of the currently selected variant
  isAnchorSheetItem?: boolean;     // True for the anchor sheet row -- renders inline toggle
}

export interface LayerDetail {
  id: string;
  type: string;
  attachment: string;
  description: string;
}

export interface FlatRoofConfig {
  deckType: 'Concrete' | 'Metal' | 'Wood' | 'Tectum' | 'LWIC over Metal' | 'LWIC over Concrete';
  existingThickness: string;
  baseAttachmentType: 'Screws and Plates' | 'Hot Tar' | 'Low-rise Foam Adhesive' | 'Tectum Fasteners' | 'Tin Tags and Nails';
  
  // Layer Arrays
  insulationLayers: LayerDetail[];
  roofingLayers: LayerDetail[];
}

export type TileStyle = 'Barcelona 900' | 'Villa 900' | 'Estate' | 'Saxony 900 Slate' | 'Saxony 900 Split-Shake' | 'Plantation' | 'Galena';
export type TileColorGrade = 'Standard' | 'Premium' | 'Slurry Coat';

export interface AnchorSheetFormula {
  useAnchorSheet: boolean;     // Toggle anchor sheet on/off
  sqftPerRoll: number;         // How many sqft one roll covers (default: 1000)
  sqPerBoxNails: number;       // 1 box nails/tags per X squares (default: 15)
}

export interface ShingleConfig {
  anchor: AnchorSheetFormula;
}

export interface TileConfig {
  style: TileStyle;
  colorGrade: TileColorGrade;
  colorDescription: string;
  useAnchorSheet: boolean;     // legacy toggle -- kept for backward compat
  anchor: AnchorSheetFormula;
}

export type MetalStyle = '5V Crimp' | 'Snap Lock' | 'Standing Seam' | 'Mechanical Standing Seam';
export type MetalType = '24ga Galv Mill' | '24ga Galv Pre-Finished' | '24ga Galv Premium' | '.032 Aluminum' | '.040 Aluminum';

export interface MetalConfig {
  style: MetalStyle;
  type: MetalType;
  color?: string;
  includeVersashield?: boolean;
}

export interface ProductDefinition {
  id: string;
  name: string;
  category: 'Shingle' | 'Flat' | 'Metal' | 'Accessory' | 'Labor' | 'Other';
  coverage: number; // Coverage per unit (e.g., 33.3 for shingles, 100 for flats)
  unit: string; // e.g., Bundle, Roll, Sq Ft, Hour
  price: number; // Cost per unit
}

export interface Photo {
  id: string;
  url: string; // Data URL or Blob URL
  timestamp: number;
  name: string;
}

export interface ReportData {
  customer: CustomerInfo;
  facets: RoofFacet[];
  edges: RoofEdge[];
  features: RoofFeature[];
  scale: number; // pixels per foot
  totalArea: number; // sq ft (flat)
  totalAreaPitch: number; // sq ft (with pitch)
  suggestedWasteFactor: number; // percentage (e.g., 0.15 for 15%)
  image: string; // base64
  imageWidth: number;
  imageHeight: number;
  analysis: RoofAnalysis | null;
}