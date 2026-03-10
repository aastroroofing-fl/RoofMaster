import { Point, RoofFacet, RoofEdge, EdgeType, MaterialItem, ReportData, FacetType, FlatRoofConfig, FeatureType, TileConfig, RoofFeature, MetalConfig } from "./types";

// =============================================================================
// GEOMETRY HELPERS
// =============================================================================

export const calculateDistance = (p1: Point, p2: Point): number => {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
};

export const calculatePolygonAreaPixels = (points: Point[]): number => {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y;
    area -= points[j].x * points[i].y;
  }
  return Math.abs(area / 2);
};

export const calculatePathLength = (points: Point[]): number => {
  let length = 0;
  for (let i = 0; i < points.length - 1; i++) {
    length += calculateDistance(points[i], points[i + 1]);
  }
  return length;
};

export const isPointInPolygon = (point: Point, vs: Point[]): boolean => {
  const x = point.x, y = point.y;
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i].x, yi = vs[i].y;
    const xj = vs[j].x, yj = vs[j].y;
    const intersect = ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

export const isPointNearPolyline = (point: Point, polyline: Point[], tolerance: number): boolean => {
  for (let i = 0; i < polyline.length - 1; i++) {
    const p1 = polyline[i];
    const p2 = polyline[i + 1];
    const dist = distanceToSegment(point, p1, p2);
    if (dist <= tolerance) return true;
  }
  return false;
};

const distanceToSegment = (p: Point, v: Point, w: Point): number => {
  const l2 = Math.pow(v.x - w.x, 2) + Math.pow(v.y - w.y, 2);
  if (l2 === 0) return calculateDistance(p, v);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  const projection = {
    x: v.x + t * (w.x - v.x),
    y: v.y + t * (w.y - v.y)
  };
  return calculateDistance(p, projection);
};

export const getPolylineMidpoint = (points: Point[]): Point => {
  if (points.length < 2) return points[0] || { x: 0, y: 0 };
  const totalLen = calculatePathLength(points);
  let target = totalLen / 2;
  for (let i = 0; i < points.length - 1; i++) {
    const dist = calculateDistance(points[i], points[i + 1]);
    if (target <= dist) {
      const ratio = target / dist;
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * ratio,
        y: points[i].y + (points[i + 1].y - points[i].y) * ratio
      };
    }
    target -= dist;
  }
  return points[points.length - 1];
};

// =============================================================================
// ROOF HELPERS
// =============================================================================

export const getPitchMultiplier = (pitch: number): number => {
  return Math.sqrt(1 + Math.pow(pitch / 12, 2));
};

export const calculateRoofComplexity = (facets: RoofFacet[], edges: RoofEdge[], scale: number): number => {
  // Base waste factor: 7%
  const BASE_WASTE = 0.07;
  // Sum all valley and hip edge lengths in feet; +1% per 75ft
  const complexEdgeFeet = edges
    .filter(e => e.type === EdgeType.VALLEY || e.type === EdgeType.HIP)
    .reduce((sum, e) => sum + (calculatePathLength(e.points) / scale), 0);
  const extraWaste = Math.floor(complexEdgeFeet / 75) * 0.01;
  return BASE_WASTE + extraWaste;
};

// =============================================================================
// FORMATTING & UI
// =============================================================================

export const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(num);
};

export const getFacetColor = (type: FacetType): string => {
  switch (type) {
    case FacetType.SHINGLE: return 'rgba(148, 163, 184, 0.4)';
    case FacetType.METAL: return 'rgba(56, 189, 248, 0.4)';
    case FacetType.FLAT: return 'rgba(203, 213, 225, 0.5)';
    case FacetType.TILE: return 'rgba(251, 146, 60, 0.4)';
    default: return 'rgba(148, 163, 184, 0.4)';
  }
};

export const getEdgeColor = (type: string): string => {
  switch (type) {
    case EdgeType.RIDGE: return '#ef4444';
    case EdgeType.HIP: return '#f97316';
    case EdgeType.VALLEY: return '#3b82f6';
    case EdgeType.EAVE: return '#10b981';
    case EdgeType.RAKE: return '#8b5cf6';
    case EdgeType.TRANSITION: return '#ec4899';
    case EdgeType.FLASHING_L: return '#eab308';
    case EdgeType.FLASHING_WALL: return '#14b8a6';
    case EdgeType.DRIP_EDGE: return '#6366f1';
    case EdgeType.TERMINATION_BAR: return '#f43f5e';
    case EdgeType.STUCCO_STOP: return '#d946ef';
    case EdgeType.COPING: return '#06b6d4';
    case EdgeType.CLEAT: return '#84cc16';
    case EdgeType.WOOD_NAILER: return '#92400e';
    case EdgeType.GUTTER: return '#0284c7';
    default: return '#94a3b8';
  }
};

export const getFeatureColor = (type: FeatureType): string => {
  switch (type) {
    case FeatureType.DRAIN: return '#0ea5e9';
    case FeatureType.SCUPPER: return '#f59e0b';
    default: return '#ffffff';
  }
};

// =============================================================================
// PRICING ENGINE
// Aastro Roofing applies a 1.6x profit/overhead multiplier to all material and
// labor costs before presenting a proposal price. This is the single most
// important constant in the entire calculation system.
// =============================================================================
export const PROFIT_MULTIPLIER = 1.6;

// =============================================================================
// JOB MULTIPLIERS (from SqFt Pricing w Multipliers sheet)
// These are applied to the base job price AFTER the 1.6x markup.
// =============================================================================
export interface JobMultipliers {
  squares: number;        // total squares (sloped + flat)
  pitch: number;          // worst-case pitch on the job
  stories: number;        // number of stories
  badAccess: boolean;     // difficult access
  complexRoof: boolean;   // complex roof geometry
  mansard: boolean;       // mansard style
  hvhz: boolean;          // High Velocity Hurricane Zone (Miami-Dade)
}

/**
 * Returns the combined multiplier to apply to the total job price.
 * Small job, access, pitch, and complexity multipliers are cumulative.
 */
export const calculateJobMultiplier = (m: JobMultipliers): { multiplier: number; notes: string[] } => {
  let multiplier = 1.0;
  const notes: string[] = [];

  // --- Small job equalizers ---
  if (m.squares < 5) {
    multiplier += 1.0; // Add 100%
    notes.push('Small job under 5 sq: +100%');
  } else if (m.squares < 10) {
    multiplier += 0.5;
    notes.push('Small job under 10 sq: +50%');
  } else if (m.squares < 15) {
    multiplier += 0.25;
    notes.push('Small job under 15 sq: +25%');
  }

  // --- Pitch surcharges ---
  if (m.mansard) {
    multiplier += 1.0;
    notes.push('Mansard: +100%');
  } else if (m.pitch > 8) {
    // Tile over 8/12
    multiplier += 1.0;
    notes.push(`Steep pitch ${m.pitch}/12 (tile): +100%`);
  } else if (m.pitch > 7) {
    multiplier += 0.5;
    notes.push(`Steep pitch ${m.pitch}/12: +50%`);
  } else if (m.pitch > 6) {
    multiplier += 0.15;
    notes.push(`Steep pitch ${m.pitch}/12: +15%`);
  }

  // --- Access ---
  if (m.badAccess) {
    multiplier += 0.2;
    notes.push('Bad access: +20%');
  }

  // --- Stories ---
  if (m.stories >= 2) {
    multiplier += 0.10;
    notes.push('2-story: +10%');
  }

  // --- Complex roof ---
  if (m.complexRoof) {
    multiplier += 0.25;
    notes.push('Complex roof: +25%');
  }

  return { multiplier, notes };
};

// =============================================================================
// EDGE LENGTH HELPER
// Extracts all relevant linear measurements from drawn edges in one pass.
// =============================================================================
interface EdgeLengths {
  eaveLen: number;
  rakeLen: number;
  ridgeLen: number;
  hipLen: number;
  valleyLen: number;
  lFlashLen: number;
  wallFlashLen: number;
  dripEdgeLen: number;
  transitionLen: number;
  gutterLen: number;
  termBarLen: number;
  stuccoStopLen: number;
  copingLen: number;
  cleatLen: number;
  nailerLen: number;
}

const getEdgeLengths = (edges: RoofEdge[], scale: number): EdgeLengths => {
  const l: EdgeLengths = {
    eaveLen: 0, rakeLen: 0, ridgeLen: 0, hipLen: 0, valleyLen: 0,
    lFlashLen: 0, wallFlashLen: 0, dripEdgeLen: 0, transitionLen: 0,
    gutterLen: 0, termBarLen: 0, stuccoStopLen: 0, copingLen: 0,
    cleatLen: 0, nailerLen: 0
  };
  edges.forEach(e => {
    const len = calculatePathLength(e.points) / scale;
    switch (e.type) {
      case EdgeType.EAVE:           l.eaveLen += len; break;
      case EdgeType.RAKE:           l.rakeLen += len; break;
      case EdgeType.RIDGE:          l.ridgeLen += len; break;
      case EdgeType.HIP:            l.hipLen += len; break;
      case EdgeType.VALLEY:         l.valleyLen += len; break;
      case EdgeType.FLASHING_L:     l.lFlashLen += len; break;
      case EdgeType.FLASHING_WALL:  l.wallFlashLen += len; break;
      case EdgeType.DRIP_EDGE:      l.dripEdgeLen += len; break;
      case EdgeType.TRANSITION:     l.transitionLen += len; break;
      case EdgeType.GUTTER:         l.gutterLen += len; break;
      case EdgeType.TERMINATION_BAR: l.termBarLen += len; break;
      case EdgeType.STUCCO_STOP:    l.stuccoStopLen += len; break;
      case EdgeType.COPING:         l.copingLen += len; break;
      case EdgeType.CLEAT:          l.cleatLen += len; break;
      case EdgeType.WOOD_NAILER:    l.nailerLen += len; break;
    }
  });
  return l;
};

// =============================================================================
// SHINGLE MATERIAL CALCULATOR
// Based on: Material_Breakdown_for_App.docx (Shingle Roof Material List)
//           Pricing_Matrix__Onich_.xlsx (Update Pricing, Quantity tabs)
// =============================================================================
export const DEFAULT_SHINGLE_ANCHOR: import('./types').AnchorSheetFormula = {
  useAnchorSheet: false,
  sqftPerRoll: 1000,
  sqPerBoxNails: 15,
};

export const calculateShingleMaterials = (data: ReportData, shingleConfig?: import('./types').ShingleConfig): MaterialItem[] => {
  const anchor = shingleConfig?.anchor ?? DEFAULT_SHINGLE_ANCHOR;
  const materials: MaterialItem[] = [];

  // --- Area ---
  const shingleFacets = data.facets.filter(f => f.type !== FacetType.FLAT && f.pitch > 0);
  let rawSqFt = 0;
  shingleFacets.forEach(f => {
    const pxArea = calculatePolygonAreaPixels(f.points);
    const sqFt = pxArea / (data.scale * data.scale);
    rawSqFt += sqFt * getPitchMultiplier(f.pitch);
  });
  const wasteSqFt = rawSqFt * (1 + data.suggestedWasteFactor);
  const squares = wasteSqFt / 100;

  // --- Linear lengths ---
  const L = getEdgeLengths(data.edges, data.scale);

  if (squares <= 0) return materials;

  // ---- SHINGLES ----
  materials.push({
    id: 'shingles',
    name: 'Shingles',
    quantity: Math.ceil(squares * 3),
    unit: 'Bundles',
    category: 'Material',
    notes: `3 bundles/sq x ${squares.toFixed(1)} sqs (incl. ${Math.round(data.suggestedWasteFactor * 100)}% waste)`,
    unitPrice: 37.00,
    variants: [
      { label: 'LandMark',           unitPrice: 37.00,  bundlesPerSq: 3 },
      { label: 'LandMark Pro',       unitPrice: 43.00,  bundlesPerSq: 3 },
      { label: 'GrandManor',         unitPrice: 100.00, bundlesPerSq: 5 },
      { label: 'Presidential Shake', unitPrice: 120.00, bundlesPerSq: 4 },
    ],
    selectedVariant: 'LandMark',
  });

  // ---- STARTER SHINGLES ----
  const starterLen = L.eaveLen + L.rakeLen;
  materials.push({
    id: 'starter',
    name: 'Starter Shingles',
    quantity: Math.ceil(starterLen / 115),
    unit: 'Bundles',
    category: 'Material',
    notes: `${Math.ceil(starterLen)}'   115 LF/bundle`,
    unitPrice: 49.00,
    variants: [
      { label: 'SwiftStarter (eaves+rakes, 115 LF/bundle)',         unitPrice: 49.00,  lfPerBundle: 115 },
      { label: 'High-Performance Starter (eaves only, 100 LF/bndl)', unitPrice: 120.00, lfPerBundle: 100 },
      { label: 'Presidential Starter (eaves only, 35 LF/bundle)',    unitPrice: 113.00, lfPerBundle: 35  },
    ],
    selectedVariant: 'SwiftStarter (eaves+rakes, 115 LF/bundle)',
  });

  // ---- RIDGE CAP SHINGLES ----
  const capLen = L.ridgeLen + L.hipLen;
  if (capLen > 0) {
    materials.push({
      id: 'ridge-cap',
      name: 'Ridge Cap Shingles',
      quantity: Math.ceil(capLen / 30),
      unit: 'Bundles',
      category: 'Material',
      notes: `Hip (${Math.ceil(L.hipLen)}') + Ridge (${Math.ceil(L.ridgeLen)}') = ${Math.ceil(capLen)}'   30 LF/bundle`,
      unitPrice: 63.00,
      variants: [
        { label: 'Shadow Ridge (30 LF/bundle)',  unitPrice: 63.00, lfPerBundle: 30 },
        { label: 'Shangle Ridge (10 LF/bundle)', unitPrice: 63.00, lfPerBundle: 10 },
        { label: 'Mountain Ridge (10 LF/bundle)', unitPrice: 63.00, lfPerBundle: 10 },
      ],
      selectedVariant: 'Shadow Ridge (30 LF/bundle)',
    });
  }

  // ---- UNDERLAYMENT ----
  materials.push({
    id: 'underlayment',
    name: 'Underlayment',
    quantity: Math.ceil(wasteSqFt / 100),
    unit: 'Rolls',
    category: 'Material',
    notes: `1 roll/100 sqft (2 layers) -- ${Math.ceil(wasteSqFt)} sqft`,
    unitPrice: 35.00,
    variants: [
      { label: '#30lb Felt ($35/roll, 1 roll/sq)',             unitPrice: 35.00, rollsPerSq: 1   },
      { label: 'RoofRunner Synthetic ($95/roll, 1 roll/5 sqs)', unitPrice: 95.00, rollsPerSq: 0.2 },
      { label: 'IR Xe by PolyStick ($59/roll, 1 roll/2 sqs)',  unitPrice: 59.00, rollsPerSq: 0.5 },
      { label: 'WinterGuard by CertainTeed ($70/roll, 1 roll/2 sqs)', unitPrice: 70.00, rollsPerSq: 0.5 },
    ],
    selectedVariant: '#30lb Felt ($35/roll, 1 roll/sq)',
  });

  // ---- DRIP EDGE ----
  const dripLen = L.eaveLen + L.rakeLen + L.dripEdgeLen;
  materials.push({
    id: 'drip-edge',
    name: 'Drip Edge (10ft pieces)',
    quantity: Math.ceil(dripLen / 10),
    unit: 'Pieces',
    category: 'Material',
    notes: `${Math.ceil(dripLen)}'   10'/piece`,
    unitPrice: 11.00,
    variants: [
      { label: '2"x2" Galvalume',        unitPrice: 10.00 },
      { label: '2"x2" Aluminum',         unitPrice: 20.00 },
      { label: '2"x2" Copper',           unitPrice: 30.00 },
      { label: '3"x3" Galvalume',        unitPrice: 11.00 },
      { label: '3"x3" Aluminum',         unitPrice: 22.00 },
      { label: '3"x3" Copper',           unitPrice: 70.00 },
      { label: '3"x3" Stainless Steel',  unitPrice: 90.00 },
      { label: '4"x4" Galvalume',        unitPrice: 13.00 },
      { label: '4"x4" Aluminum',         unitPrice: 26.00 },
      { label: '4"x4" Copper',           unitPrice: 90.00 },
      { label: '4"x4" Stainless Steel',  unitPrice: 90.00 },
    ],
    selectedVariant: '3"x3" Galvalume',
  });

  // ---- VALLEY METAL ----
  if (L.valleyLen > 0) {
    materials.push({
      id: 'valley-metal',
      name: 'Valley Metal',
      quantity: Math.ceil(L.valleyLen / 50),
      unit: 'Rolls',
      category: 'Material',
      notes: `${Math.ceil(L.valleyLen)}' valley   50'/roll`,
      unitPrice: 60.00,
      variants: [
        { label: `16"x50' Roll -- Galvalume`,      unitPrice: 60.00  },
        { label: `16"x50' Roll -- Aluminum`,       unitPrice: 125.00 },
        { label: `16"x50' Roll -- Copper`,         unitPrice: 600.00 },
        { label: `W-Style 18"x10' -- Galvalume`,   unitPrice: 35.00  },
        { label: `W-Style 18"x10' -- Aluminum`,    unitPrice: 70.00  },
        { label: `W-Style 18"x10' -- Copper`,      unitPrice: 300.00 },
        { label: `W-Style 18"x10' -- Stainless`,   unitPrice: 300.00 },
      ],
      selectedVariant: `16"x50' Roll -- Galvalume`,
    });
  }

  // ---- L-FLASHING ----
  const totalLFlash = L.lFlashLen + L.wallFlashLen;
  if (totalLFlash > 0) {
    materials.push({
      id: 'l-flashing',
      name: 'L-Flashing (10ft pieces)',
      quantity: Math.ceil(totalLFlash / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(totalLFlash)}'   10'/piece`,
      unitPrice: 14.00,
      variants: [
        { label: `4"x5"x10' -- Galvalume`,       unitPrice: 14.00 },
        { label: `4"x5"x10' -- Aluminum`,        unitPrice: 28.00 },
        { label: `4"x5"x10' -- Copper`,          unitPrice: 90.00 },
        { label: `4"x5"x10' -- Stainless Steel`, unitPrice: 90.00 },
        { label: `5"x7"x10' -- Galvalume`,       unitPrice: 15.00 },
        { label: `5"x7"x10' -- Aluminum`,        unitPrice: 30.00 },
        { label: `5"x7"x10' -- Copper`,          unitPrice: 98.00 },
        { label: `5"x7"x10' -- Stainless Steel`, unitPrice: 98.00 },
        { label: 'Custom -- Galvalume',            unitPrice: 0.00  },
        { label: 'Custom -- Aluminum',             unitPrice: 0.00  },
      ],
      selectedVariant: `4"x5"x10' -- Galvalume`,
    });
  }

  // ---- ROOFING NAILS ----
  materials.push({
    id: 'roofing-nails',
    name: 'Roofing Nails',
    quantity: Math.ceil(wasteSqFt / 1500),
    unit: 'Boxes',
    category: 'Material',
    notes: `1 box/1500 sqft`,
    unitPrice: 45.00,
    variants: [
      { label: '3/4" Galvanized Coils',     unitPrice: 40.00  },
      { label: '1.25" Galvanized Coils',    unitPrice: 45.00  },
      { label: '1.75" Galvanized Coils',    unitPrice: 50.00  },
      { label: '3/4" Stainless Steel Coils',  unitPrice: 230.00 },
      { label: '1.25" Stainless Steel Coils', unitPrice: 230.00 },
      { label: '1.75" Stainless Steel Coils', unitPrice: 230.00 },
    ],
    selectedVariant: '1.25" Galvanized Coils',
  });

  // ---- ANCHOR SHEET (optional for shingle) ----
  {
    const anchorSqFt = anchor.sqftPerRoll;
    const anchorQty  = anchor.useAnchorSheet ? Math.ceil(wasteSqFt / anchorSqFt) : 0;
    materials.push({
      id: 'anchor-sheet',
      name: 'Anchor Sheet',
      quantity: anchorQty,
      unit: 'Rolls',
      category: 'Material',
      notes: anchor.useAnchorSheet
        ? `1 roll/${anchorSqFt} sqft -- ${Math.ceil(wasteSqFt)} sqft`
        : 'Toggle ON to include anchor sheet',
      unitPrice: 115.00,
      requiresDescription: true,
      isAnchorSheetItem: true,
      variants: [
        { label: 'Westlake SwiftAnchor Mechanically Fastened (1 roll/1000 sqft)', unitPrice: 115.00, rollsPerSq: 0.1 },
        { label: '#30lb Felt -- hot asphalt only (1 roll/200 sqft)',               unitPrice: 35.00,  rollsPerSq: 0.5 },
        { label: 'Flintlastic SA NailBase (1 roll/1000 sqft)',                    unitPrice: 120.00, rollsPerSq: 0.1 },
      ],
      selectedVariant: 'Westlake SwiftAnchor Mechanically Fastened (1 roll/1000 sqft)',
    });
  }

  // ---- DECK NAILS + TIN TAGS ----
  {
    const boxesPerAnchor = Math.ceil(squares / anchor.sqPerBoxNails);
    const boxesNoAnchor  = Math.ceil(wasteSqFt / 1500);
    materials.push({
      id: 'deck-nails',
      name: 'Deck Nails',
      quantity: anchor.useAnchorSheet ? boxesPerAnchor : boxesNoAnchor,
      unit: 'Boxes',
      category: 'Material',
      notes: anchor.useAnchorSheet
        ? `Anchor sheet: 1 box/${anchor.sqPerBoxNails} sqs x ${Math.ceil(squares)} sqs`
        : `1 box/1500 sqft x ${Math.ceil(wasteSqFt)} sqft`,
      unitPrice: 57.00,
    });
    materials.push({
      id: 'tin-tags',
      name: 'Tin Tags',
      quantity: anchor.useAnchorSheet ? boxesPerAnchor : 0,
      unit: 'Boxes',
      category: 'Material',
      notes: anchor.useAnchorSheet
        ? `Anchor sheet: 1 box/${anchor.sqPerBoxNails} sqs x ${Math.ceil(squares)} sqs`
        : 'Not required -- no anchor sheet selected',
      unitPrice: 55.00,
    });
  }

  // ---- MODIFIED ROOFING CEMENT ----
  // $50/pail -- 1 pail per 1000 sqft (10 squares)
  materials.push({
    id: 'roofing-cement',
    name: 'Modified Roofing Cement',
    quantity: Math.max(1, Math.ceil(wasteSqFt / 1000)),
    unit: 'Pails',
    category: 'Material',
    notes: `1 pail/1000 sqft x ${Math.ceil(wasteSqFt)} sqft`,
    unitPrice: 50.00
  });

  // ---- PLYWOOD SEAM TAPE ----
  // $25/roll -- 1 roll per 100 sqft
  materials.push({
    id: 'seam-tape',
    name: 'Plywood Seam Tape',
    quantity: Math.ceil(wasteSqFt / 100),
    unit: 'Rolls',
    category: 'Material',
    notes: `1 roll/100 sqft`,
    unitPrice: 25.00
  });

  // ---- PLYWOOD (allowance: 3 sheets per job minimum) ----
  // $65/sheet includes labor
  materials.push({
    id: 'plywood',
    name: 'Plywood (Allowance)',
    quantity: 3,
    unit: 'Sheets',
    category: 'Material',
    notes: 'Min 3 sheets included. Adjust for bad deck.',
    unitPrice: 65.00
  });

  // ---- PIPE LEADS ----
  materials.push({ id: 'pipe-boot-2', name: '2" Pipe Leads', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 13.00, requiresDescription: true });
  materials.push({ id: 'pipe-boot-3', name: '3" Pipe Leads', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 15.00, requiresDescription: true });

  // ---- RIDGE VENT ----
  const ridgeVentVariants = [
    { label: '4ft Sections ($13/pc)',  unitPrice: 13.00 },
    { label: 'Rolled (20ft roll, $80/roll)', unitPrice: 80.00 },
  ];
  if (L.ridgeLen > 0) {
    materials.push({
      id: 'ridge-vent',
      name: 'Ridge Vent',
      quantity: Math.ceil(L.ridgeLen / 4),
      unit: 'Pieces',
      category: 'Accessory',
      notes: `${Math.ceil(L.ridgeLen)}'   4'/pc`,
      unitPrice: 13.00,
      variants: ridgeVentVariants,
      selectedVariant: '4ft Sections ($13/pc)',
    });
  } else {
    materials.push({ id: 'ridge-vent', name: 'Ridge Vent', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 13.00, variants: ridgeVentVariants, selectedVariant: '4ft Sections ($13/pc)' });
  }

  // ---- GOOSENECK VENTS ----
  const gooseneckVariants = [
    { label: '10" Galvalume',        unitPrice: 35.00  },
    { label: '10" Aluminum',         unitPrice: 70.00  },
    { label: '10" Copper',           unitPrice: 140.00 },
    { label: '10" Stainless Steel',  unitPrice: 140.00 },
    { label: '6" Galvalume',         unitPrice: 35.00  },
    { label: '6" Aluminum',          unitPrice: 70.00  },
    { label: '6" Copper',            unitPrice: 140.00 },
    { label: '6" Stainless Steel',   unitPrice: 140.00 },
  ];
  materials.push({ id: 'gooseneck', name: 'Gooseneck Vent', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 35.00, variants: gooseneckVariants, selectedVariant: '10" Galvalume' });

  // ---- SOLAR POWERED VENTS ----
  materials.push({ id: 'solar-vent', name: 'Solar Powered Vent', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 1500.00 });

  // ---- SKYLIGHTS ----
  const skylightVariants = [
    { label: `2'x2' Clear -- Mill Finish`,   unitPrice: 600.00 },
    { label: `2'x2' Clear -- Bronze`,        unitPrice: 600.00 },
    { label: `2'x2' Tinted -- Mill Finish`,  unitPrice: 600.00 },
    { label: `2'x2' Tinted -- Bronze`,       unitPrice: 600.00 },
    { label: `2'x4' Clear -- Mill Finish`,   unitPrice: 650.00 },
    { label: `2'x4' Clear -- Bronze`,        unitPrice: 650.00 },
    { label: `2'x4' Tinted -- Mill Finish`,  unitPrice: 650.00 },
    { label: `2'x4' Tinted -- Bronze`,       unitPrice: 650.00 },
  ];
  const skylightSpecialVariants = [
    { label: 'Clear -- Mill Finish',  unitPrice: 1000.00 },
    { label: 'Clear -- Bronze',       unitPrice: 1000.00 },
    { label: 'Tinted -- Mill Finish', unitPrice: 1000.00 },
    { label: 'Tinted -- Bronze',      unitPrice: 1000.00 },
  ];
  materials.push({ id: 'skylight', name: 'Skylights (Standard)', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 600.00, variants: skylightVariants, selectedVariant: "2'x2' Clear -- Mill Finish" });
  materials.push({ id: 'skylight-special', name: 'Skylights (Special)', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 1000.00, variants: skylightSpecialVariants, selectedVariant: 'Clear -- Mill Finish' });

  // ---- GUTTERS ----
  if (L.gutterLen > 0) {
    materials.push({ id: 'gutters', name: 'Gutters', quantity: Math.ceil(L.gutterLen), unit: 'Linear Ft', category: 'Accessory', requiresDescription: true });
  }

  // Labor handled by Job Incidentals in ReportView -- not added here.
  return materials;
};

// =============================================================================
// TILE MATERIAL CALCULATOR
// Based on: Material_Breakdown_for_App.docx (Tile Roof Material List)
//           Pricing_Matrix__Onich_.xlsx (Update Pricing tab)
// =============================================================================
export const calculateTileMaterials = (data: ReportData, config: TileConfig): MaterialItem[] => {
  const tileAnchor = config.anchor ?? { useAnchorSheet: config.useAnchorSheet, sqftPerRoll: 1000, sqPerBoxNails: 15 };
  const materials: MaterialItem[] = [];

  // --- Area ---
  const tileFacets = data.facets.filter(f => f.type !== FacetType.FLAT && f.pitch > 0);
  let rawSqFt = 0;
  tileFacets.forEach(f => {
    const pxArea = calculatePolygonAreaPixels(f.points);
    const sqFt = pxArea / (data.scale * data.scale);
    rawSqFt += sqFt * getPitchMultiplier(f.pitch);
  });
  const wasteSqFt = rawSqFt * (1 + data.suggestedWasteFactor);
  const squares = wasteSqFt / 100;

  // --- Linear lengths ---
  const L = getEdgeLengths(data.edges, data.scale);

  if (squares <= 0) return materials;

  // ---- TILE ----
  // Concrete Standard Color:  $130/sq
  // Concrete Color Blend:     $140/sq
  // Concrete Slurry Coat:     $210/sq
  // Concrete Galena (Designer): $260/sq
  let tileUnitPrice = 130.00;
  let tileName = `Tile: ${config.style}`;
  if (config.style === 'Galena') {
    tileUnitPrice = 260.00;
    tileName = 'Tile: Galena (Designer)';
  } else if (config.colorGrade === 'Slurry Coat') {
    tileUnitPrice = 210.00;
    tileName = `Tile: ${config.style} (Slurry Coat)`;
  } else if (config.colorGrade === 'Premium') {
    tileUnitPrice = 140.00;
    tileName = `Tile: ${config.style} (Color Blend)`;
  }
  materials.push({
    id: 'tile',
    name: tileName,
    quantity: Math.ceil(squares),
    unit: 'Squares',
    category: 'Material',
    notes: config.colorDescription ? `Color: ${config.colorDescription}` : `${Math.ceil(squares)} sqs (incl. ${Math.round(data.suggestedWasteFactor * 100)}% waste)`,
    unitPrice: tileUnitPrice,
    requiresDescription: true,
    variants: [
      { label: 'Concrete Standard -- Standard Color',  unitPrice: 130.00 },
      { label: 'Concrete Standard -- Color Blend',     unitPrice: 140.00 },
      { label: 'Concrete Standard -- Slurry Coat',     unitPrice: 210.00 },
      { label: 'Concrete Designer -- Galena',          unitPrice: 260.00 },
      { label: 'Clay -- 2-Piece Mission',              unitPrice: 0.00   },
      { label: 'Clay -- 2-Piece Monarch',              unitPrice: 0.00   },
      { label: 'Clay -- 1-Piece "S" Tile',             unitPrice: 0.00   },
    ],
    selectedVariant: 'Concrete Standard -- Standard Color',
  });

  // ---- RIDGE & HIP TILE ----
  // $3.90-$4.00/LF (Standard: $3.90, Color Blend/Slurry: $4.00)
  const capLen = L.ridgeLen + L.hipLen;
  const ridgeTilePrice = config.colorGrade === 'Standard' ? 3.90 : 4.00;
  if (capLen > 0) {
    materials.push({
      id: 'ridge-tile',
      name: 'Ridge/Hip Tile',
      quantity: Math.ceil(capLen),
      unit: 'Linear Ft',
      category: 'Material',
      notes: `Hip (${Math.ceil(L.hipLen)}') + Ridge (${Math.ceil(L.ridgeLen)}')`,
      unitPrice: ridgeTilePrice,
      requiresDescription: true,
      variants: [
        { label: 'Concrete -- Standard Color',  unitPrice: 3.90 },
        { label: 'Concrete -- Color Blend',     unitPrice: 4.00 },
        { label: 'Concrete -- Slurry Coat',     unitPrice: 4.00 },
        { label: 'Concrete Designer',          unitPrice: 4.00 },
        { label: 'Clay (to match field tile)', unitPrice: 0.00 },
      ],
      selectedVariant: 'Concrete -- Standard Color',
    });
  }

  // ---- RAKE TILE ----
  // Same price per LF as ridge tile
  if (L.rakeLen > 0) {
    materials.push({
      id: 'rake-tile',
      name: 'Rake Tile',
      quantity: Math.ceil(L.rakeLen),
      unit: 'Linear Ft',
      category: 'Material',
      notes: `${Math.ceil(L.rakeLen)}' rake`,
      unitPrice: ridgeTilePrice,
      requiresDescription: true,
      variants: [
        { label: 'Concrete -- Standard Color',  unitPrice: 3.90 },
        { label: 'Concrete -- Color Blend',     unitPrice: 4.00 },
        { label: 'Concrete -- Slurry Coat',     unitPrice: 4.00 },
        { label: 'Concrete Designer',          unitPrice: 4.00 },
        { label: 'Clay (to match field tile)', unitPrice: 0.00 },
      ],
      selectedVariant: 'Concrete -- Standard Color',
    });
  }

  // ---- RIDGE METAL ----
  // Calculated by Hip + Ridge measurement. ~$20-25/piece (10ft)
  if (capLen > 0) {
    materials.push({
      id: 'ridge-metal',
      name: 'Ridge Metal (10ft pieces)',
      quantity: Math.ceil(capLen / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(capLen)}'   10'`,
      unitPrice: 20.00,
      requiresDescription: true
    });
  }

  // ---- EAVE CLOSURE ----
  // Galvalume $27 | Aluminum $55 | Copper $90 (per 10ft piece)
  if (L.eaveLen > 0) {
    materials.push({
      id: 'eave-closure',
      name: 'Eave Closure (10ft pieces)',
      quantity: Math.ceil(L.eaveLen / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(L.eaveLen)}' eave   10'`,
      unitPrice: 27.00,
      requiresDescription: true,
      variants: [
        { label: 'Galvalume', unitPrice: 27.00 },
        { label: 'Aluminum',  unitPrice: 55.00 },
        { label: 'Copper',    unitPrice: 90.00 },
      ],
      selectedVariant: 'Galvalume',
    });
  }

  // ---- DRIP EDGE ----
  // Installed at eave AND rake. Galvalume 3x3: $11 | Aluminum: $22 | Copper: $70
  const dripLen = L.eaveLen + L.rakeLen;
  materials.push({
    id: 'drip-edge',
    name: 'Drip Edge (10ft pieces)',
    quantity: Math.ceil(dripLen / 10),
    unit: 'Pieces',
    category: 'Material',
    notes: `Eaves (${Math.ceil(L.eaveLen)}') + Rakes (${Math.ceil(L.rakeLen)}')`,
    unitPrice: 11.00,
    requiresDescription: true,
    variants: [
      { label: '2"x2" Galvalume',       unitPrice: 10.00 },
      { label: '2"x2" Aluminum',        unitPrice: 20.00 },
      { label: '2"x2" Copper',          unitPrice: 30.00 },
      { label: '3"x3" Galvalume',       unitPrice: 11.00 },
      { label: '3"x3" Aluminum',        unitPrice: 22.00 },
      { label: '3"x3" Copper',          unitPrice: 70.00 },
      { label: '3"x3" Stainless Steel', unitPrice: 90.00 },
      { label: '4"x4" Galvalume',       unitPrice: 13.00 },
      { label: '4"x4" Aluminum',        unitPrice: 26.00 },
      { label: '4"x4" Copper',          unitPrice: 90.00 },
    ],
    selectedVariant: '3"x3" Galvalume',
  });

  // ---- VALLEY METAL ----
  // 16"x50' Roll: Galvalume $60 | Aluminum $125 | Copper $600
  if (L.valleyLen > 0) {
    materials.push({
      id: 'valley-metal',
      name: 'Valley Metal',
      quantity: Math.ceil(L.valleyLen / 50),
      unit: 'Rolls',
      category: 'Material',
      notes: `${Math.ceil(L.valleyLen)}' valley   50'/roll`,
      unitPrice: 60.00,
      requiresDescription: true,
      variants: [
        { label: `16"x50' Roll -- Galvalume`,    unitPrice: 60.00  },
        { label: `16"x50' Roll -- Aluminum`,     unitPrice: 125.00 },
        { label: `16"x50' Roll -- Copper`,       unitPrice: 600.00 },
        { label: `W-Style 18"x10' -- Galvalume`, unitPrice: 35.00  },
        { label: `W-Style 18"x10' -- Aluminum`,  unitPrice: 70.00  },
        { label: `W-Style 18"x10' -- Copper`,    unitPrice: 300.00 },
        { label: `W-Style 18"x10' -- Stainless`, unitPrice: 300.00 },
      ],
      selectedVariant: `16"x50' Roll -- Galvalume`,
    });
  }

  // ---- L-FLASHING ----
  if (L.wallFlashLen > 0 || L.lFlashLen > 0) {
    materials.push({
      id: 'l-flashing',
      name: 'L-Flashing (10ft pieces)',
      quantity: Math.ceil((L.wallFlashLen + L.lFlashLen) / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(L.wallFlashLen + L.lFlashLen)}'   10'`,
      unitPrice: 14.00,
      requiresDescription: true,
      variants: [
        { label: `4"x5"x10' -- Galvalume`,       unitPrice: 14.00 },
        { label: `4"x5"x10' -- Aluminum`,        unitPrice: 28.00 },
        { label: `4"x5"x10' -- Copper`,          unitPrice: 90.00 },
        { label: `4"x5"x10' -- Stainless Steel`, unitPrice: 90.00 },
        { label: `5"x7"x10' -- Galvalume`,       unitPrice: 15.00 },
        { label: `5"x7"x10' -- Aluminum`,        unitPrice: 30.00 },
        { label: `5"x7"x10' -- Copper`,          unitPrice: 98.00 },
        { label: `5"x7"x10' -- Stainless Steel`, unitPrice: 98.00 },
        { label: 'Custom -- Galvalume',            unitPrice: 0.00  },
        { label: 'Custom -- Aluminum',             unitPrice: 0.00  },
      ],
      selectedVariant: `4"x5"x10' -- Galvalume`,
    });
  }

  // ---- UNDERLAYMENT ----
  // Westlake TileSeal HT: 200 sqft/roll, 1 layer = 1 roll per 200 sqft
  // SA NailBase (anchor): 1000 sqft/roll, 1 layer = 1 roll per 1000 sqft
  // Default to TileSeal HT over SA NailBase (most common combo)
  materials.push({
    id: 'underlayment-tileseal',
    name: 'Tile Underlayment',
    quantity: Math.ceil(wasteSqFt / 200),
    unit: 'Rolls',
    category: 'Material',
    notes: `1 roll/200 sqft -- ${Math.ceil(wasteSqFt)} sqft`,
    unitPrice: 98.00,
    requiresDescription: true,
    variants: [
      { label: 'Westlake TileSeal HT (1 roll/200 sqft)',                unitPrice: 98.00,  rollsPerSq: 0.5 },
      { label: 'Flintlastic GMS Cap -- hot asphalt (1 roll/100 sqft)',   unitPrice: 75.00,  rollsPerSq: 1.0 },
      { label: 'Flintlastic SA Cap -- self adhered (1 roll/100 sqft)',    unitPrice: 85.00,  rollsPerSq: 1.0 },
    ],
    selectedVariant: 'Westlake TileSeal HT (1 roll/200 sqft)',
  });

  materials.push({
    id: 'anchor-sheet',
    name: 'Anchor Sheet',
    quantity: tileAnchor.useAnchorSheet ? Math.ceil(wasteSqFt / tileAnchor.sqftPerRoll) : 0,
    unit: 'Rolls',
    category: 'Material',
    notes: tileAnchor.useAnchorSheet
      ? `1 roll/${tileAnchor.sqftPerRoll} sqft -- ${Math.ceil(wasteSqFt)} sqft`
      : 'Toggle ON to include anchor sheet',
    unitPrice: 115.00,
    requiresDescription: true,
    isAnchorSheetItem: true,
    variants: [
      { label: 'Westlake SwiftAnchor Mechanically Fastened (1 roll/1000 sqft)', unitPrice: 115.00, rollsPerSq: 0.1  },
      { label: '#30lb Felt -- hot asphalt only (1 roll/200 sqft)',               unitPrice: 35.00,  rollsPerSq: 0.5  },
      { label: 'Flintlastic SA NailBase (1 roll/1000 sqft)',                    unitPrice: 120.00, rollsPerSq: 0.1  },
    ],
    selectedVariant: 'Westlake SwiftAnchor Mechanically Fastened (1 roll/1000 sqft)',
  });

  // ---- MORTAR ----
  // 1 bag per 10ft Hip/Ridge | 1 bag per 20ft Rake
  // Grey mortar: $15/bag | White mortar: $20/bag
  const isWhite = config.colorDescription.toLowerCase().includes('white');
  const mortarBags = Math.ceil((L.ridgeLen + L.hipLen) / 10) + Math.ceil(L.rakeLen / 20);
  if (mortarBags > 0) {
    materials.push({
      id: 'mortar',
      name: `Mortar (${isWhite ? 'White' : 'Grey'})`,
      quantity: mortarBags,
      unit: 'Bags',
      category: 'Material',
      notes: `Hip/Ridge: ${Math.ceil((L.ridgeLen + L.hipLen) / 10)} bags + Rake: ${Math.ceil(L.rakeLen / 20)} bags`,
      unitPrice: isWhite ? 20.00 : 15.00,
      requiresDescription: true,
      variants: [
        { label: 'Grey Mortar',  unitPrice: 15.00 },
        { label: 'White Mortar', unitPrice: 20.00 },
      ],
      selectedVariant: isWhite ? 'White Mortar' : 'Grey Mortar',
    });
  }

  // ---- OXIDE ----
  // $29-35/unit -- 1 unit per ~5 bags of mortar (skip for white)
  if (!isWhite && mortarBags > 0) {
    materials.push({
      id: 'oxide',
      name: 'Oxide',
      quantity: Math.max(1, Math.ceil(mortarBags / 5)),
      unit: 'Units',
      category: 'Material',
      notes: '~1 unit per 5 bags of mortar',
      unitPrice: 29.00,
      requiresDescription: true
    });
  }

  // ---- ROOFING NAILS ----
  // 1.25" RS Coils: $45/box -- 1 box per 1500 sqft
  materials.push({
    id: 'roofing-nails',
    name: 'Roofing Nails',
    quantity: Math.ceil(wasteSqFt / 1500),
    unit: 'Boxes',
    category: 'Material',
    notes: `1 box/1500 sqft`,
    unitPrice: 45.00,
    variants: [
      { label: '3/4" Galvanized Coils',      unitPrice: 40.00  },
      { label: '1.25" Galvanized Coils',     unitPrice: 45.00  },
      { label: '1.75" Galvanized Coils',     unitPrice: 50.00  },
      { label: '3/4" Stainless Steel Coils', unitPrice: 230.00 },
      { label: '1.25" Stainless Steel Coils',unitPrice: 230.00 },
      { label: '1.75" Stainless Steel Coils',unitPrice: 230.00 },
    ],
    selectedVariant: '1.25" Galvanized Coils',
  });

  // ---- DECK NAILS + TIN TAGS ----
  // Required when using anchor sheet: 1 box of each per 15 squares (1500 sqft)
  // When no anchor sheet: still include deck nails for field tile fastening, qty driven by squares / 15
  {
    const boxesPerAnchor = Math.ceil(squares / tileAnchor.sqPerBoxNails);
    const boxesNoAnchor  = Math.ceil(squares / 50);
    materials.push({
      id: 'deck-nails',
      name: 'Deck Nails',
      quantity: tileAnchor.useAnchorSheet ? boxesPerAnchor : boxesNoAnchor,
      unit: 'Boxes',
      category: 'Material',
      notes: tileAnchor.useAnchorSheet
        ? `Anchor sheet: 1 box/${tileAnchor.sqPerBoxNails} sqs x ${Math.ceil(squares)} sqs`
        : `No anchor sheet: ${boxesNoAnchor} box(es)`,
      unitPrice: 57.00
    });
    materials.push({
      id: 'tin-tags',
      name: 'Tin Tags',
      quantity: tileAnchor.useAnchorSheet ? boxesPerAnchor : 0,
      unit: 'Boxes',
      category: 'Material',
      notes: tileAnchor.useAnchorSheet
        ? `Anchor sheet: 1 box/${tileAnchor.sqPerBoxNails} sqs x ${Math.ceil(squares)} sqs`
        : 'Not required -- no anchor sheet selected',
      unitPrice: 55.00
    });
  }

  // ---- MODIFIED ROOF CEMENT ----
  // $45/pail -- 1 pail per 1000 sqft
  materials.push({
    id: 'roof-cement',
    name: 'Modified Roof Cement',
    quantity: Math.max(1, Math.ceil(wasteSqFt / 1000)),
    unit: 'Pails',
    category: 'Material',
    notes: `1 pail/1000 sqft`,
    unitPrice: 45.00
  });

  // ---- PLYWOOD SEAM TAPE ----
  materials.push({
    id: 'seam-tape',
    name: 'Plywood Seam Tape',
    quantity: Math.ceil(wasteSqFt / 100),
    unit: 'Rolls',
    category: 'Material',
    unitPrice: 25.00
  });

  // ---- PLYWOOD ----
  materials.push({ id: 'plywood', name: 'Plywood (Allowance)', quantity: 3, unit: 'Sheets', category: 'Material', unitPrice: 65.00, notes: 'Min 3 sheets. Adjust for bad deck.' });

  // ---- ACCESSORIES (manual qty) ----
  materials.push({ id: 'lead-2', name: '2" Pipe Leads', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 13.00 });
  materials.push({ id: 'lead-3', name: '3" Pipe Leads', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 15.00 });
  const tileGooseneckVariants = [
    { label: '10" Galvalume', unitPrice: 35.00 }, { label: '10" Aluminum', unitPrice: 70.00 },
    { label: '10" Copper', unitPrice: 140.00 }, { label: '10" Stainless Steel', unitPrice: 140.00 },
    { label: '6" Galvalume', unitPrice: 35.00 }, { label: '6" Aluminum', unitPrice: 70.00 },
    { label: '6" Copper', unitPrice: 140.00 }, { label: '6" Stainless Steel', unitPrice: 140.00 },
  ];
  const tileSkylightVariants = [
    { label: "2'x2' Clear -- Mill Finish", unitPrice: 600.00 }, { label: "2'x2' Clear -- Bronze", unitPrice: 600.00 },
    { label: "2'x2' Tinted -- Mill Finish", unitPrice: 600.00 }, { label: "2'x4' Clear -- Mill Finish", unitPrice: 650.00 },
    { label: "2'x4' Clear -- Bronze", unitPrice: 650.00 }, { label: "2'x4' Tinted -- Mill Finish", unitPrice: 650.00 },
  ];
  const tileSkylightSpecialVariants = [
    { label: 'Clear -- Mill Finish', unitPrice: 1000.00 }, { label: 'Clear -- Bronze', unitPrice: 1000.00 },
    { label: 'Tinted -- Mill Finish', unitPrice: 1000.00 }, { label: 'Tinted -- Bronze', unitPrice: 1000.00 },
  ];
  const tileAsphaltPrimerVariants = [
    { label: 'Spray ($15)', unitPrice: 15.00 }, { label: 'Gallon ($30)', unitPrice: 30.00 }, { label: '5 Gallons ($60)', unitPrice: 60.00 },
  ];
  materials.push({ id: 'gooseneck', name: 'Gooseneck Vent', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 35.00, variants: tileGooseneckVariants, selectedVariant: '10" Galvalume' });
  materials.push({ id: 'solar-vent', name: 'Solar Powered Vent', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 1500.00 });
  materials.push({ id: 'skylight', name: 'Skylights (Standard)', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 600.00, variants: tileSkylightVariants, selectedVariant: "2'x2' Clear -- Mill Finish" });
  materials.push({ id: 'skylight-special', name: 'Skylights (Special)', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 1000.00, variants: tileSkylightSpecialVariants, selectedVariant: 'Clear -- Mill Finish' });
  materials.push({ id: 'asphalt-primer', name: 'Asphalt Primer', quantity: 0, unit: 'Units', category: 'Material', unitPrice: 30.00, variants: tileAsphaltPrimerVariants, selectedVariant: 'Gallon ($30)' });

  if (L.gutterLen > 0) {
    materials.push({ id: 'gutters', name: 'Gutters', quantity: Math.ceil(L.gutterLen), unit: 'Linear Ft', category: 'Accessory', requiresDescription: true });
  }

  // Labor handled by Job Incidentals in ReportView -- not added here.
  return materials;
};

// =============================================================================
// METAL MATERIAL CALCULATOR
// Based on: Material_Breakdown_for_App.docx (Metal Roof Material List)
//           Pricing_Matrix__Onich_.xlsx (Update Pricing, Metal Roof Pricing)
// =============================================================================
export const calculateMetalMaterials = (data: ReportData, config: MetalConfig): MaterialItem[] => {
  const materials: MaterialItem[] = [];

  // --- Panel price per sqft based on style + type ---
  // 5V Crimp:
  //   24ga Mill $1.50/sqft | Standard $2.00/sqft | Premium $2.25/sqft
  //   .032 Alum $4.00/sqft | .040 Alum $5.00/sqft
  // Snap Lock Standing Seam:
  //   24ga Mill $1.75 | Standard $2.25 | Premium $2.50
  //   .032 Alum $4.25 | .040 Alum $5.25
  // Mechanical Standing Seam:
  //   24ga Mill $2.00 | Standard $2.50 | Premium $3.00
  //   .032 Alum $4.50 | .040 Alum $5.50
  const panelPriceMap: Record<string, Record<string, number>> = {
    '5V Crimp':                    { '24ga Galv Mill': 1.50, '24ga Galv Pre-Finished': 2.00, '24ga Galv Premium': 2.25, '.032 Aluminum': 4.00, '.040 Aluminum': 5.00 },
    'Snap Lock':                   { '24ga Galv Mill': 1.75, '24ga Galv Pre-Finished': 2.25, '24ga Galv Premium': 2.50, '.032 Aluminum': 4.25, '.040 Aluminum': 5.25 },
    'Standing Seam':               { '24ga Galv Mill': 1.75, '24ga Galv Pre-Finished': 2.25, '24ga Galv Premium': 2.50, '.032 Aluminum': 4.25, '.040 Aluminum': 5.25 },
    'Mechanical Standing Seam':    { '24ga Galv Mill': 2.00, '24ga Galv Pre-Finished': 2.50, '24ga Galv Premium': 3.00, '.032 Aluminum': 4.50, '.040 Aluminum': 5.50 },
  };

  // Trim price multiplier (relative to 26ga Galv Mill baseline price)
  // Used for all trim pieces: drip, valley, hip, ridge, wall flashing, z-flashing
  const trimPriceMap: Record<string, number> = {
    '24ga Galv Mill': 1.0,
    '24ga Galv Pre-Finished': 1.1,
    '24ga Galv Premium': 1.2,
    '.032 Aluminum': 1.35,
    '.040 Aluminum': 1.45,
  };

  const panelPriceSqFt = panelPriceMap[config.style]?.[config.type] ?? 1.50;
  const trimMult = trimPriceMap[config.type] ?? 1.0;

  // --- Area ---
  const metalFacets = data.facets.filter(f => f.type !== FacetType.FLAT && f.pitch > 0);
  let rawSqFt = 0;
  metalFacets.forEach(f => {
    const pxArea = calculatePolygonAreaPixels(f.points);
    const sqFt = pxArea / (data.scale * data.scale);
    rawSqFt += sqFt * getPitchMultiplier(f.pitch);
  });
  const wasteSqFt = rawSqFt * (1 + data.suggestedWasteFactor);
  const squares = wasteSqFt / 100;

  // --- Linear lengths ---
  const L = getEdgeLengths(data.edges, data.scale);

  if (squares <= 0) return materials;

  // ---- METAL PANELS ----
  // Priced per sqft (converted: 1 square = 100 sqft)
  materials.push({
    id: 'metal-panels',
    name: `Metal Panels: ${config.style}`,
    quantity: Math.ceil(wasteSqFt),
    unit: 'Sq Ft',
    category: 'Material',
    notes: config.color ? `Color: ${config.color} -- ${squares.toFixed(1)} sqs` : `${squares.toFixed(1)} sqs (incl. waste)`,
    unitPrice: panelPriceSqFt,
    requiresDescription: true,
    variants: [
      { label: '5V Crimp -- 24ga Galv Mill Finish',         unitPrice: 1.50 },
      { label: '5V Crimp -- 24ga Galv Standard Finish',     unitPrice: 2.00 },
      { label: '5V Crimp -- 24ga Galv Premium Finish',      unitPrice: 2.25 },
      { label: '5V Crimp -- .032 Prefinished Aluminum',     unitPrice: 4.00 },
      { label: '5V Crimp -- .040 Prefinished Aluminum',     unitPrice: 5.00 },
      { label: 'Snap Lock -- 24ga Galv Mill Finish',        unitPrice: 1.75 },
      { label: 'Snap Lock -- 24ga Galv Standard Finish',    unitPrice: 2.25 },
      { label: 'Snap Lock -- 24ga Galv Premium Finish',     unitPrice: 2.50 },
      { label: 'Snap Lock -- .032 Prefinished Aluminum',    unitPrice: 4.25 },
      { label: 'Snap Lock -- .040 Prefinished Aluminum',    unitPrice: 5.25 },
      { label: 'Mech. Seam -- 24ga Galv Mill Finish',       unitPrice: 2.00 },
      { label: 'Mech. Seam -- 24ga Galv Standard Finish',   unitPrice: 2.50 },
      { label: 'Mech. Seam -- 24ga Galv Premium Finish',    unitPrice: 3.00 },
      { label: 'Mech. Seam -- .032 Prefinished Aluminum',   unitPrice: 4.50 },
      { label: 'Mech. Seam -- .040 Prefinished Aluminum',   unitPrice: 5.50 },
    ],
    selectedVariant: `${config.style} -- ${config.type === '24ga Galv Mill' ? '24ga Galv Mill Finish' : config.type}`,
  });

  // ---- BULLNOSE DRIP EDGE (Eaves + Rakes) ----
  // 26ga Mill: $21/piece (10') | Standard: $23 | Premium: $25 | .032 Alum: $28 | .040 Alum: $30
  const bullNoseLen = L.eaveLen + L.rakeLen;
  if (bullNoseLen > 0) {
    materials.push({
      id: 'bullnose-drip',
      name: 'Bullnose Drip Edge (10ft pieces)',
      quantity: Math.ceil(bullNoseLen / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `Eaves (${Math.ceil(L.eaveLen)}') + Rakes (${Math.ceil(L.rakeLen)}')`,
      unitPrice: 21.00 * trimMult,
      requiresDescription: true
    });
  }

  // ---- VALLEY METAL (10ft pieces) ----
  // Mill: $33 | Standard: $39 | Premium: $43 | .032 Alum: $55 | .040 Alum: $65
  if (L.valleyLen > 0) {
    materials.push({
      id: 'valley-metal',
      name: 'Valley Metal (10ft pieces)',
      quantity: Math.ceil(L.valleyLen / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(L.valleyLen)}' valley   10'`,
      unitPrice: 33.00 * trimMult,
      requiresDescription: true
    });
    // Valley clips: 2 sides x valley length   10ft
    // Mill: $7 | Standard: $14 | Premium: $17 | .032 Alum: $19 | .040 Alum: $22
    materials.push({
      id: 'valley-clips',
      name: 'Valley Clips (10ft pieces)',
      quantity: Math.ceil(L.valleyLen / 10) * 2,
      unit: 'Pieces',
      category: 'Material',
      notes: `2 sides x ${Math.ceil(L.valleyLen / 10)} valley pieces`,
      unitPrice: 7.00 * trimMult
    });
  }

  // ---- HIP METAL (10ft pieces) ----
  // Mill: $21 | Standard: $25 | Premium: $30 | .032 Alum: $36 | .040 Alum: $42
  if (L.hipLen > 0) {
    materials.push({
      id: 'hip-metal',
      name: 'Hip Metal (10ft pieces)',
      quantity: Math.ceil(L.hipLen / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(L.hipLen)}' hip   10'`,
      unitPrice: 21.00 * trimMult,
      requiresDescription: true
    });
  }

  // ---- RIDGE CAP (10ft pieces) ----
  // Mill: $21 | Standard: $25 | Premium: $30 | .032 Alum: $36 | .040 Alum: $42
  if (L.ridgeLen > 0) {
    materials.push({
      id: 'ridge-cap',
      name: 'Ridge Cap (10ft pieces)',
      quantity: Math.ceil(L.ridgeLen / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(L.ridgeLen)}' ridge   10'`,
      unitPrice: 21.00 * trimMult,
      requiresDescription: true
    });
  }

  // ---- WALL FLASHING (10ft pieces) ----
  // Mill: $21 | Standard: $25 | Premium: $30 | .032: $28 | .040: $32
  const flashLen = L.lFlashLen + L.wallFlashLen;
  if (flashLen > 0) {
    materials.push({
      id: 'wall-flashing',
      name: 'Wall/L-Flashing (10ft pieces)',
      quantity: Math.ceil(flashLen / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(flashLen)}'   10'`,
      unitPrice: 21.00 * trimMult,
      requiresDescription: true
    });
  }

  // ---- Z-FLASHING (Hip + Ridge x 2 sides) ----
  // Mill: $9/pc | Standard: $11 | Premium: $11 | .032 Alum: $15 | .040 Alum: $16
  const zFlashBaseLen = L.ridgeLen + L.hipLen;
  if (zFlashBaseLen > 0) {
    const zQty = Math.ceil((zFlashBaseLen * 2) / 10);
    materials.push({
      id: 'z-flashing',
      name: 'Z-Flashing (10ft pieces)',
      quantity: zQty,
      unit: 'Pieces',
      category: 'Material',
      notes: `(Hip + Ridge) x 2 sides = ${Math.ceil(zFlashBaseLen * 2)}'   10'`,
      unitPrice: 9.00 * trimMult
    });
    // Butyl tape: 1 roll per 50ft (installed at hip & ridge, 2 sides)
    // $10/roll
    materials.push({
      id: 'butyl-tape',
      name: 'Butyl Tape (50ft rolls)',
      quantity: Math.ceil((zFlashBaseLen * 2) / 50),
      unit: 'Rolls',
      category: 'Accessory',
      notes: `Hip + Ridge x 2 sides = ${Math.ceil(zFlashBaseLen * 2)}'   50'/roll`,
      unitPrice: 10.00
    });
  }

  // ---- PANEL STARTER (at transitions) ----
  // 26ga Mill: $7/pc (10') | Standard: $10 | Premium: $10 | .032 Alum: $14 | .040 Alum: $14
  if (L.transitionLen > 0) {
    materials.push({
      id: 'panel-starter',
      name: 'Panel Starter (10ft pieces)',
      quantity: Math.ceil(L.transitionLen / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(L.transitionLen)}' transition   10'`,
      unitPrice: 7.00 * trimMult,
      requiresDescription: true
    });
  }

  // ---- CLIPS ----
  // 1 clip per sqft -- 26ga Galv: $0.65/clip | .032 Alum: $1.00 | .040 Alum: $1.00
  const clipPrice = config.type.includes('Aluminum') ? 1.00 : 0.65;
  materials.push({
    id: 'clips',
    name: 'Panel Clips',
    quantity: Math.ceil(wasteSqFt), // 1 per sqft
    unit: 'Each',
    category: 'Material',
    notes: `1 clip/sqft x ${Math.ceil(wasteSqFt)} sqft`,
    unitPrice: clipPrice
  });

  // ---- PANCAKE SCREWS ----
  // $20/bag (250 screws) -- roughly 1 screw per sqft
  materials.push({
    id: 'pancake-screws',
    name: 'Pancake Screws (250/bag)',
    quantity: Math.ceil(wasteSqFt / 250),
    unit: 'Bags',
    category: 'Accessory',
    unitPrice: 20.00
  });

  // ---- RIVETS ----
  // $20/bag -- 1 bag per 1000 sqft (10 squares)
  materials.push({
    id: 'rivets',
    name: 'Rivets (250/bag)',
    quantity: Math.max(1, Math.ceil(wasteSqFt / 1000)),
    unit: 'Bags',
    category: 'Accessory',
    notes: `1 bag/1000 sqft`,
    unitPrice: 20.00
  });

  // ---- CAULKING ----
  // $8/tube -- 1 tube per 500 sqft
  materials.push({
    id: 'caulking',
    name: 'Caulking',
    quantity: Math.max(1, Math.ceil(wasteSqFt / 500)),
    unit: 'Tubes',
    category: 'Accessory',
    notes: `1 tube/500 sqft`,
    unitPrice: 8.00
  });

  // ---- PAINT ----
  // $8/tube -- 1 tube per 500 sqft
  materials.push({
    id: 'paint',
    name: 'Touch-up Paint',
    quantity: Math.max(1, Math.ceil(wasteSqFt / 500)),
    unit: 'Tubes',
    category: 'Accessory',
    unitPrice: 8.00
  });

  // ---- PIPE BOOTS ----
  // $22/each
  materials.push({ id: 'pipe-boots', name: 'Pipe Boots', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 22.00, requiresDescription: true });

  // ---- UNDERLAYMENT ----
  // Westlake TileSeal HT: $98/roll, 200 sqft/roll
  materials.push({
    id: 'underlayment',
    name: 'Underlayment',
    quantity: Math.ceil(wasteSqFt / 200),
    unit: 'Rolls',
    category: 'Material',
    notes: `1 roll/200 sqft -- ${Math.ceil(wasteSqFt)} sqft`,
    unitPrice: 98.00,
    requiresDescription: true,
    variants: [
      { label: '#30lb Felt ($35/roll, 1 roll/sq)',              unitPrice: 35.00, rollsPerSq: 1   },
      { label: 'Westlake TileSeal HT ($98/roll, 1 roll/2 sqs)', unitPrice: 98.00, rollsPerSq: 0.5 },
      { label: 'IR Xe by PolyStick ($59/roll, 1 roll/2 sqs)',   unitPrice: 59.00, rollsPerSq: 0.5 },
      { label: 'VersaShield Fire Barrier ($175/roll, 1 roll/3.5 sqs)', unitPrice: 175.00, rollsPerSq: 0.29 },
    ],
    selectedVariant: 'Westlake TileSeal HT ($98/roll, 1 roll/2 sqs)',
  });

  // ---- VERSASHIELD (HVHZ fire barrier) ----
  // $175/roll, 350 sqft/roll -- optional for HVHZ zones
  if (config.includeVersashield) {
    materials.push({
      id: 'versashield',
      name: 'VersaShield Fire Barrier',
      quantity: Math.ceil(wasteSqFt / 350),
      unit: 'Rolls',
      category: 'Material',
      notes: `HVHZ: 1 roll/350 sqft x ${Math.ceil(wasteSqFt)} sqft`,
      unitPrice: 175.00
    });
  }

  // ---- TIN TAGS ----
  materials.push({
    id: 'tin-tags',
    name: 'Tin Tags',
    quantity: Math.ceil(wasteSqFt / 1500),
    unit: 'Boxes',
    category: 'Material',
    unitPrice: 55.00
  });

  // ---- DECK NAILS ----
  materials.push({
    id: 'deck-nails',
    name: 'Deck Nails',
    quantity: Math.ceil(wasteSqFt / 1500),
    unit: 'Boxes',
    category: 'Material',
    unitPrice: 57.00
  });

  // ---- PLYWOOD ----
  materials.push({ id: 'plywood', name: 'Plywood (Allowance)', quantity: 3, unit: 'Sheets', category: 'Material', unitPrice: 65.00, notes: 'Min 3 sheets.' });

  // ---- CUSTOM TRIM ----
  // $35/piece (10ft), qty 0 (manual)
  materials.push({ id: 'custom-trim', name: 'Custom Trim', quantity: 0, unit: 'Pieces', category: 'Material', unitPrice: 35.00 * trimMult, requiresDescription: true });

  // ---- VENTS ----
  const metalGooseneckVariants = [
    { label: '10" Galvalume', unitPrice: 35.00 }, { label: '10" Aluminum', unitPrice: 70.00 },
    { label: '10" Copper', unitPrice: 140.00 }, { label: '10" Stainless Steel', unitPrice: 140.00 },
    { label: '6" Galvalume', unitPrice: 35.00 }, { label: '6" Aluminum', unitPrice: 70.00 },
    { label: '6" Copper', unitPrice: 140.00 }, { label: '6" Stainless Steel', unitPrice: 140.00 },
  ];
  const metalSkylightVariants = [
    { label: "2'x2' Clear -- Mill Finish", unitPrice: 600.00 }, { label: "2'x2' Clear -- Bronze", unitPrice: 600.00 },
    { label: "2'x4' Clear -- Mill Finish", unitPrice: 650.00 }, { label: "2'x4' Clear -- Bronze", unitPrice: 650.00 },
    { label: "2'x4' Tinted -- Mill Finish", unitPrice: 650.00 }, { label: "2'x4' Tinted -- Bronze", unitPrice: 650.00 },
  ];
  const metalSkylightSpecialVariants = [
    { label: 'Clear -- Mill Finish', unitPrice: 1000.00 }, { label: 'Clear -- Bronze', unitPrice: 1000.00 },
    { label: 'Tinted -- Mill Finish', unitPrice: 1000.00 }, { label: 'Tinted -- Bronze', unitPrice: 1000.00 },
  ];
  const metalAsphaltPrimerVariants = [
    { label: 'Spray ($15)', unitPrice: 15.00 }, { label: 'Gallon ($30)', unitPrice: 30.00 }, { label: '5 Gallons ($60)', unitPrice: 60.00 },
  ];
  materials.push({ id: 'gooseneck', name: 'Gooseneck Vent', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 35.00, variants: metalGooseneckVariants, selectedVariant: '10" Galvalume' });
  materials.push({ id: 'solar-vent', name: 'Solar Powered Vent', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 1500.00 });
  materials.push({ id: 'skylight', name: 'Skylights (Standard)', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 600.00, variants: metalSkylightVariants, selectedVariant: "2'x2' Clear -- Mill Finish" });
  materials.push({ id: 'skylight-special', name: 'Skylights (Special)', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 1000.00, variants: metalSkylightSpecialVariants, selectedVariant: 'Clear -- Mill Finish' });
  materials.push({ id: 'asphalt-primer', name: 'Asphalt Primer', quantity: 0, unit: 'Units', category: 'Material', unitPrice: 30.00, variants: metalAsphaltPrimerVariants, selectedVariant: 'Gallon ($30)' });

  if (L.gutterLen > 0) {
    materials.push({ id: 'gutters', name: 'Gutters', quantity: Math.ceil(L.gutterLen), unit: 'Linear Ft', category: 'Accessory', requiresDescription: true });
  }

  // Labor handled by Job Incidentals in ReportView -- not added here.
  return materials;
};

// =============================================================================
// FLAT ROOF MATERIAL CALCULATOR
// Based on: Material_Breakdown_for_App.docx (BUR Flat Roofing Material List)
//           Pricing_Matrix__Onich_.xlsx (Flat Roof, Material List tabs)
// =============================================================================
export const calculateFlatMaterials = (data: ReportData, config: FlatRoofConfig): MaterialItem[] => {
  const materials: MaterialItem[] = [];
  const WASTE = 1.07; // 7% flat roof waste factor

  // --- Area ---
  const flatFacets = data.facets.filter(f => f.type === FacetType.FLAT || f.pitch === 0);
  let flatAreaSqFt = 0;
  flatFacets.forEach(f => {
    flatAreaSqFt += calculatePolygonAreaPixels(f.points) / (data.scale * data.scale);
  });
  const wastedSqFt = flatAreaSqFt * WASTE;
  const deckSquares = Math.ceil(wastedSqFt / 100);

  // --- Linear lengths ---
  const L = getEdgeLengths(data.edges, data.scale);

  // Wall flashing area: accumulate from edges with wallHeight property
  let wallFlashingAreaSqFt = 0;
  data.edges.forEach(e => {
    if (e.type === EdgeType.FLASHING_WALL) {
      const len = calculatePathLength(e.points) / data.scale;
      wallFlashingAreaSqFt += len * (e.wallHeight || 1.5);
    }
  });
  const wastedWallFlashSqFt = wallFlashingAreaSqFt * WASTE;

  // Membrane squares = deck + wall flashing (membranes go up walls)
  const membraneSquares = Math.ceil((wastedSqFt + wastedWallFlashSqFt) / 100);

  // --- Point features ---
  const drainCount = data.features.filter(f => f.type === FeatureType.DRAIN).length;
  const scupperCount = data.features.filter(f => f.type === FeatureType.SCUPPER).length;

  if (deckSquares <= 0) return materials;

  // ---- ATTACHMENT / ANCHOR (base layer to deck) ----
  // Screws & Plates (Metal deck): 1 screw + 1 plate per sqft -- $0.10 each
  // Tin Tags & Nails (Wood deck): 1 box per 1500 sqft -- $55/box
  // Tectum Fasteners: 1 per sqft -- $0.15 each
  // Low-rise Foam Adhesive: 1 unit per 500 sqft -- $40/unit
  switch (config.baseAttachmentType) {
    case 'Screws and Plates':
      materials.push({
        id: 'screws-plates',
        name: 'Screws & Plates (Metal Deck)',
        quantity: Math.ceil(wastedSqFt * 2), // 1 screw + 1 plate per sqft x 2
        unit: 'Each',
        category: 'Material',
        notes: `1 screw + 1 plate per sqft x ${Math.ceil(wastedSqFt)} sqft`,
        unitPrice: 0.10
      });
      break;
    case 'Tin Tags and Nails':
      materials.push({
        id: 'tin-tags-nails',
        name: 'Tin Tags & Nails (Wood Deck)',
        quantity: Math.ceil(wastedSqFt / 1500),
        unit: 'Boxes ea.',
        category: 'Material',
        notes: `1 box ea. per 1500 sqft`,
        unitPrice: 55.00
      });
      break;
    case 'Tectum Fasteners':
      materials.push({
        id: 'tectum-fasteners',
        name: 'Tectum Fasteners',
        quantity: Math.ceil(wastedSqFt),
        unit: 'Each',
        category: 'Material',
        notes: `1 per sqft x ${Math.ceil(wastedSqFt)} sqft`,
        unitPrice: 0.15
      });
      break;
    case 'Low-rise Foam Adhesive':
      materials.push({
        id: 'lowrise-foam',
        name: 'Low-Rise Foam Adhesive',
        quantity: Math.ceil(wastedSqFt / 500),
        unit: 'Units',
        category: 'Material',
        notes: `1 unit/500 sqft x ${Math.ceil(wastedSqFt)} sqft`,
        unitPrice: 40.00
      });
      break;
    case 'Hot Tar':
      // 40lbs per square per layer, sold in 50lb kegs
      const hotTarLbs = (wastedSqFt / 100) * 40;
      materials.push({
        id: 'hot-asphalt-anchor',
        name: 'Type IV Hot Asphalt (Anchor)',
        quantity: Math.ceil(hotTarLbs / 50),
        unit: 'Kegs (50lb)',
        category: 'Material',
        notes: `40 lbs/sq x ${deckSquares} sqs = ${Math.ceil(hotTarLbs)} lbs   50lb kegs`,
        unitPrice: 50.00
      });
      break;
  }

  // ---- INSULATION LAYERS (dynamic) ----
  // 6 pieces per square (100 sqft), rounded up
  // Attachment options: Screws & Plates, Hot Tar, Low-rise Foam
  config.insulationLayers.forEach((layer, index) => {
    if (!layer.type) return;
    const desc = layer.description ? ` -- ${layer.description}` : '';
    const qty = deckSquares * 6;

    materials.push({
      id: `insulation-${index}`,
      name: `Insulation Layer ${index + 1}: ${layer.type}${desc}`,
      quantity: qty,
      unit: 'Pieces',
      category: 'Material',
      notes: `6 pcs/sq x ${deckSquares} sqs. Attach: ${layer.attachment || 'None'}`,
      unitPrice: 15.00 // ~$150/sq = $1.50/sqft base; adjust per product
    });

    // If hot tar attached, add asphalt for this insulation layer
    if (layer.attachment?.toLowerCase() === 'hot tar') {
      const lbs = (wastedSqFt / 100) * 40;
      materials.push({
        id: `hot-asphalt-ins-${index}`,
        name: `Type IV Hot Asphalt (Insulation Layer ${index + 1})`,
        quantity: Math.ceil(lbs / 50),
        unit: 'Kegs (50lb)',
        category: 'Material',
        notes: `40 lbs/sq x ${deckSquares} sqs`,
        unitPrice: 50.00
      });
    }
  });

  // ---- ROOFING LAYERS (dynamic) ----
  // 1 roll per membrane square (deck area + wall flashing)
  config.roofingLayers.forEach((layer, index) => {
    if (!layer.type) return;
    const desc = layer.description ? ` -- ${layer.description}` : '';

    materials.push({
      id: `roofing-${index}`,
      name: `Roofing Layer ${index + 1}: ${layer.type}${desc}`,
      quantity: membraneSquares,
      unit: 'Rolls',
      category: 'Material',
      notes: `1 roll/sq x ${membraneSquares} sqs (deck + wall flash + 7% waste). Attach: ${layer.attachment || 'None'}`,
      unitPrice: 105.00 // SA Cap sheet base price; varies by product
    });

    // If hot tar, add asphalt for this membrane layer
    if (layer.attachment?.toLowerCase() === 'hot tar') {
      const lbs = ((wastedSqFt + wastedWallFlashSqFt) / 100) * 40;
      materials.push({
        id: `hot-asphalt-roof-${index}`,
        name: `Type IV Hot Asphalt (Roofing Layer ${index + 1})`,
        quantity: Math.ceil(lbs / 50),
        unit: 'Kegs (50lb)',
        category: 'Material',
        notes: `40 lbs/sq x ${membraneSquares} sqs`,
        unitPrice: 50.00
      });
    }
  });

  // ---- DRIP EDGE (flat roof perimeter) ----
  // $12.50/piece (10ft)
  const flatDripLen = L.dripEdgeLen + L.eaveLen + L.rakeLen;
  if (flatDripLen > 0) {
    materials.push({
      id: 'drip-edge-flat',
      name: 'Drip Edge (Flat Roof, 10ft pieces)',
      quantity: Math.ceil((flatDripLen * WASTE) / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(flatDripLen)}' perimeter   10' + 7% waste`,
      unitPrice: 12.50,
      requiresDescription: true
    });
  }

  // ---- WOOD NAILER ----
  if (L.nailerLen > 0) {
    materials.push({
      id: 'wood-nailer',
      name: 'PT Wood Nailer',
      quantity: Math.ceil((L.nailerLen * WASTE) / 10) * 10, // round to nearest 10ft
      unit: 'Linear Ft',
      category: 'Material',
      notes: `${Math.ceil(L.nailerLen)}' drawn + 7% waste, rounded to 10'`,
      unitPrice: 1.50,
      requiresDescription: true
    });
  }

  // ---- TERMINATION BAR ----
  // $1.00/LF
  if (L.termBarLen > 0) {
    materials.push({
      id: 'term-bar',
      name: 'Termination Bar',
      quantity: Math.ceil(L.termBarLen * WASTE),
      unit: 'Linear Ft',
      category: 'Accessory',
      notes: `${Math.ceil(L.termBarLen)}' + 7% waste`,
      unitPrice: 1.00,
      requiresDescription: true
    });
  }

  // ---- STUCCO STOP ----
  // $3.50/LF
  if (L.stuccoStopLen > 0) {
    materials.push({
      id: 'stucco-stop',
      name: 'Stucco Stop',
      quantity: Math.ceil(L.stuccoStopLen * WASTE),
      unit: 'Linear Ft',
      category: 'Accessory',
      notes: `${Math.ceil(L.stuccoStopLen)}' + 7% waste`,
      unitPrice: 3.50,
      requiresDescription: true
    });
  }

  // ---- COPING METAL ----
  // Galvalume $35/piece (10ft) | Aluminum $70 | Copper $140
  if (L.copingLen > 0) {
    materials.push({
      id: 'coping',
      name: 'Coping Metal Galvalume (10ft pieces)',
      quantity: Math.ceil((L.copingLen * WASTE) / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(L.copingLen)}' + 7% waste   10'`,
      unitPrice: 35.00,
      requiresDescription: true
    });
    // Cleat for metal: goes under coping -- $3.50/LF
    materials.push({
      id: 'cleat-coping',
      name: 'Cleat for Coping Metal',
      quantity: Math.ceil(L.copingLen * WASTE),
      unit: 'Linear Ft',
      category: 'Material',
      notes: `Matches coping length`,
      unitPrice: 3.50
    });
  }

  // ---- CLEAT ----
  if (L.cleatLen > 0) {
    materials.push({
      id: 'cleat',
      name: 'Cleat Metal (4")',
      quantity: Math.ceil((L.cleatLen * WASTE) / 10),
      unit: 'Pieces (10ft)',
      category: 'Material',
      notes: `${Math.ceil(L.cleatLen)}' + 7% waste   10'`,
      unitPrice: 3.50,
      requiresDescription: true
    });
  }

  // ---- L-FLASHING ----
  if (L.lFlashLen > 0 || L.wallFlashLen > 0) {
    materials.push({
      id: 'l-flashing',
      name: 'L-Flashing (10ft pieces)',
      quantity: Math.ceil(((L.lFlashLen + L.wallFlashLen) * WASTE) / 10),
      unit: 'Pieces',
      category: 'Material',
      notes: `${Math.ceil(L.lFlashLen + L.wallFlashLen)}'   10'`,
      unitPrice: 14.00,
      requiresDescription: true
    });
  }

  // ---- GRANULES ----
  // $15/unit -- 1 unit per 10 membrane squares
  materials.push({
    id: 'granules',
    name: 'Granules',
    quantity: Math.max(1, Math.ceil(membraneSquares / 10)),
    unit: 'Buckets',
    category: 'Material',
    notes: `1 bucket/10 sqs x ${membraneSquares} membrane sqs`,
    unitPrice: 15.00
  });

  // ---- MODIFIED ROOF MASTIC ----
  // $45/unit -- 1 unit per 10 membrane squares
  materials.push({
    id: 'mastic',
    name: 'Modified Roof Mastic',
    quantity: Math.max(1, Math.ceil(membraneSquares / 10)),
    unit: 'Buckets',
    category: 'Material',
    notes: `1 bucket/10 sqs`,
    unitPrice: 45.00
  });

  // ---- ASPHALT PRIMER ----
  materials.push({ id: 'asphalt-primer', name: 'Asphalt Primer (Gallons)', quantity: 0, unit: 'Gallons', category: 'Material', unitPrice: 28.00, requiresDescription: true });

  // ---- CANT STRIP ----
  // $50/bundle (1 bundle per 95ft of wall flashing)
  if (L.wallFlashLen > 0) {
    materials.push({
      id: 'cant-strip',
      name: 'Cant Strip',
      quantity: Math.ceil(L.wallFlashLen / 95),
      unit: 'Bundles',
      category: 'Material',
      notes: `1 bundle/95' of wall flashing x ${Math.ceil(L.wallFlashLen)}'`,
      unitPrice: 50.00
    });
  }

  // ---- DRAINS ----
  // $250/each
  if (drainCount > 0) {
    materials.push({ id: 'drains', name: 'Drains', quantity: drainCount, unit: 'Each', category: 'Accessory', unitPrice: 250.00, requiresDescription: true });
  } else {
    materials.push({ id: 'drains', name: 'Drains', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 250.00, requiresDescription: true });
  }

  // ---- SCUPPERS ----
  // $200/each (Galvanized) | $100 (Update Pricing tab)
  if (scupperCount > 0) {
    materials.push({ id: 'scuppers', name: 'Scuppers', quantity: scupperCount, unit: 'Each', category: 'Accessory', unitPrice: 200.00, requiresDescription: true });
  } else {
    materials.push({ id: 'scuppers', name: 'Scuppers', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 200.00, requiresDescription: true });
  }

  // ---- PITCH PANS ----
  materials.push({ id: 'pitch-pans-small', name: 'Pitch Pans (Small)', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 75.00, requiresDescription: true });
  materials.push({ id: 'pitch-pans-large', name: 'Pitch Pans (Large)', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 125.00, requiresDescription: true });

  // ---- AC JACKS ----
  materials.push({ id: 'ac-jacks', name: 'A/C Jacks', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 150.00, requiresDescription: true });

  // ---- AP VENTS / BREATHER VENTS / GOOSENECK ----
  materials.push({ id: 'ap-vents', name: 'AP Vents (10")', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 40.00, requiresDescription: true });
  materials.push({ id: 'breather-vents', name: 'Breather Vents', quantity: 0, unit: 'Each', category: 'Accessory', requiresDescription: true });
  materials.push({ id: 'gooseneck', name: 'Gooseneck Vents', quantity: 0, unit: 'Each', category: 'Accessory', unitPrice: 35.00, requiresDescription: true });

  // ---- LEAD DRIVE PINS ----
  materials.push({ id: 'lead-drive-pins', name: 'Lead Drive Pins', quantity: 0, unit: 'Boxes', category: 'Accessory', requiresDescription: true });

  // ---- SKYLIGHTS ----
  materials.push({ id: 'skylight-flat', name: 'Skylights (Standard)', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 600.00, requiresDescription: true });
  materials.push({ id: 'skylight-special-flat', name: 'Skylights (Special)', quantity: 0, unit: 'Pieces', category: 'Accessory', unitPrice: 1000.00, requiresDescription: true });

  // ---- PLYWOOD ----
  materials.push({ id: 'plywood', name: 'Plywood (Allowance)', quantity: 3, unit: 'Sheets', category: 'Material', unitPrice: 65.00 });

  // ---- GUTTERS ----
  if (L.gutterLen > 0) {
    materials.push({ id: 'gutters', name: 'Gutters', quantity: Math.ceil(L.gutterLen), unit: 'Linear Ft', category: 'Accessory', requiresDescription: true });
  }

  // ---- EXTRA FLAT ROOF ITEMS (manual) ----
  materials.push({ id: 'propane', name: 'Propane', quantity: 0, unit: 'Tanks', category: 'Accessory' });
  materials.push({ id: 'mop-yarn', name: 'Mop Yarn and Staples', quantity: 0, unit: 'Lump Sum', category: 'Accessory' });
  materials.push({ id: 'smart-flashing', name: 'Smart Flashing', quantity: 0, unit: 'Pails/Tubes', category: 'Material' });

  // Labor handled by Job Incidentals in ReportView -- not added here.

  return materials;
};

// =============================================================================
// PROPOSAL PRICE CALCULATOR
// Computes the total material cost, then applies the 1.6x profit/overhead
// multiplier to arrive at the proposal price shown to the customer.
// Also accepts optional job multipliers (pitch, access, size, etc.)
// =============================================================================
export interface ProposalTotals {
  materialCost: number;       // Raw material + labor cost (contractor cost)
  proposalPrice: number;      // After 1.6x markup (what customer sees)
  adjustedPrice: number;      // After job multipliers (small job, pitch, etc.)
  perSquare: number;          // Adjusted price per roofing square
  squares: number;            // Total squares
  multiplierNotes: string[];  // List of applied multipliers
}

export const calculateProposalTotals = (
  materials: MaterialItem[],
  totalSquares: number,
  jobMultipliers?: Partial<JobMultipliers>
): ProposalTotals => {
  // Sum all line items
  const materialCost = materials.reduce((sum, item) => {
    return sum + (item.quantity * (item.unitPrice ?? 0));
  }, 0);

  // Apply Aastro's 1.6x profit/overhead multiplier
  const proposalPrice = materialCost * PROFIT_MULTIPLIER;

  // Apply job multipliers if provided
  let adjustedPrice = proposalPrice;
  let multiplierNotes: string[] = [];

  if (jobMultipliers && totalSquares > 0) {
    const fullMultipliers: JobMultipliers = {
      squares: jobMultipliers.squares ?? totalSquares,
      pitch: jobMultipliers.pitch ?? 0,
      stories: jobMultipliers.stories ?? 1,
      badAccess: jobMultipliers.badAccess ?? false,
      complexRoof: jobMultipliers.complexRoof ?? false,
      mansard: jobMultipliers.mansard ?? false,
      hvhz: jobMultipliers.hvhz ?? false,
    };

    const { multiplier, notes } = calculateJobMultiplier(fullMultipliers);
    adjustedPrice = proposalPrice * multiplier;
    multiplierNotes = notes;
  }

  return {
    materialCost,
    proposalPrice,
    adjustedPrice,
    perSquare: totalSquares > 0 ? adjustedPrice / totalSquares : 0,
    squares: totalSquares,
    multiplierNotes
  };
};

// =============================================================================
// MAIN ENTRY POINT
// Routes to the correct calculator based on the dominant roof type in the job.
// Falls back to shingle if mixed or unknown.
// =============================================================================
export const calculateMaterials = (data: ReportData): MaterialItem[] => {
  // Determine dominant roof type
  const facetTypes = data.facets.map(f => f.type);
  const hasTile = facetTypes.includes(FacetType.TILE);
  const hasMetal = facetTypes.includes(FacetType.METAL);
  const hasFlat = facetTypes.includes(FacetType.FLAT);
  const hasShingle = facetTypes.includes(FacetType.SHINGLE);

  // Priority: Tile > Metal > Flat > Shingle
  // For mixed roofs, the calling code (ReportView) should call each
  // calculator separately and combine results.
  if (hasTile) {
    return calculateTileMaterials(data, {
      style: 'Barcelona 900',
      colorGrade: 'Standard',
      colorDescription: '',
      useAnchorSheet: false,
      anchor: { useAnchorSheet: false, sqftPerRoll: 1000, sqPerBoxNails: 15 }
    });
  }
  if (hasMetal) {
    return calculateMetalMaterials(data, {
      style: '5V Crimp',
      type: '24ga Galv Mill',
      includeVersashield: false
    });
  }
  if (hasFlat && !hasShingle) {
    return calculateFlatMaterials(data, {
      deckType: 'Wood',
      existingThickness: '1',
      baseAttachmentType: 'Screws and Plates',
      insulationLayers: [],
      roofingLayers: []
    });
  }

  // Default: shingle
  return calculateShingleMaterials(data);
};