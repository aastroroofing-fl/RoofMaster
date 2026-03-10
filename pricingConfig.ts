// ============================================================
// pricingConfig.ts — Single source of truth for all pricing
// Saved to localStorage. Edit via gear icon → Pricing Admin.
// ============================================================

export interface VariantPrice { label: string; price: number; }
export interface MaterialPriceConfig {
  id: string; name: string; basePrice: number; unit: string;
  variants?: VariantPrice[];
  selectedVariant?: string;
}
export interface RoofPricingConfig {
  roofType: 'Shingle' | 'Tile' | 'Metal' | 'Flat';
  items: MaterialPriceConfig[];
}

export interface AnchorFormulaDefaults {
  shingle: { sqftPerRoll: number; sqPerBoxNails: number };
  tile:    { sqftPerRoll: number; sqPerBoxNails: number };
}

export const DEFAULT_ANCHOR_FORMULAS: AnchorFormulaDefaults = {
  shingle: { sqftPerRoll: 1000, sqPerBoxNails: 15 },
  tile:    { sqftPerRoll: 1000, sqPerBoxNails: 15 },
};

const ANCHOR_FORMULA_KEY = 'roofmaster_anchor_formulas_v1';

export const loadAnchorFormulas = (): AnchorFormulaDefaults => {
  try {
    const raw = localStorage.getItem(ANCHOR_FORMULA_KEY);
    if (!raw) return { ...DEFAULT_ANCHOR_FORMULAS };
    return JSON.parse(raw);
  } catch { return { ...DEFAULT_ANCHOR_FORMULAS }; }
};

export const saveAnchorFormulas = (f: AnchorFormulaDefaults) =>
  localStorage.setItem(ANCHOR_FORMULA_KEY, JSON.stringify(f));

export const DEFAULT_PRICING: RoofPricingConfig[] = [
  {
    roofType: 'Shingle',
    items: [
      {
        id: 'shingles', name: "Shingles", basePrice: 37.0, unit: 'Bundles',
        selectedVariant: "LandMark",
        variants: [
          { label: "LandMark", price: 37.0 },
          { label: "LandMark Pro", price: 43.0 },
          { label: "GrandManor", price: 100.0 },
          { label: "Presidential Shake", price: 120.0 },
        ],
      },
      {
        id: 'starter', name: "Starter Shingles", basePrice: 49.0, unit: 'Bundles',
        selectedVariant: "SwiftStarter (eaves+rakes, 115 LF/bundle)",
        variants: [
          { label: "SwiftStarter (eaves+rakes, 115 LF/bundle)", price: 49.0 },
          { label: "High-Performance Starter (eaves only, 100 LF/bndl)", price: 120.0 },
          { label: "Presidential Starter (eaves only, 35 LF/bundle)", price: 113.0 },
        ],
      },
      {
        id: 'ridge-cap', name: "Ridge Cap Shingles", basePrice: 63.0, unit: 'Bundles',
        selectedVariant: "Shadow Ridge (30 LF/bundle)",
        variants: [
          { label: "Shadow Ridge (30 LF/bundle)", price: 63.0 },
          { label: "Shangle Ridge (10 LF/bundle)", price: 63.0 },
          { label: "Mountain Ridge (10 LF/bundle)", price: 63.0 },
        ],
      },
      {
        id: 'underlayment', name: "Underlayment", basePrice: 35.0, unit: 'Rolls',
        selectedVariant: "#30lb Felt ($35/roll, 1 roll/sq)",
        variants: [
          { label: "#30lb Felt ($35/roll, 1 roll/sq)", price: 35.0 },
          { label: "RoofRunner Synthetic ($95/roll, 1 roll/5 sqs)", price: 95.0 },
          { label: "IR Xe by PolyStick ($59/roll, 1 roll/2 sqs)", price: 59.0 },
          { label: "WinterGuard by CertainTeed ($70/roll, 1 roll/2 sqs)", price: 70.0 },
        ],
      },
      {
        id: 'drip-edge', name: "Drip Edge (10ft pieces)", basePrice: 11.0, unit: 'Pieces',
        selectedVariant: "3",
        variants: [
          { label: "2", price: 10.0 },
          { label: "2", price: 20.0 },
          { label: "2", price: 30.0 },
          { label: "3", price: 11.0 },
          { label: "3", price: 22.0 },
          { label: "3", price: 70.0 },
          { label: "3", price: 90.0 },
          { label: "4", price: 13.0 },
          { label: "4", price: 26.0 },
          { label: "4", price: 90.0 },
          { label: "4", price: 90.0 },
        ],
      },
      {
        id: 'valley-metal', name: "Valley Metal", basePrice: 60.0, unit: 'Rolls',
        selectedVariant: "16",
        variants: [
          { label: "16", price: 60.0 },
          { label: "16", price: 125.0 },
          { label: "16", price: 600.0 },
          { label: "W-Style 18", price: 35.0 },
          { label: "W-Style 18", price: 70.0 },
          { label: "W-Style 18", price: 300.0 },
          { label: "W-Style 18", price: 300.0 },
        ],
      },
      {
        id: 'l-flashing', name: "L-Flashing (10ft pieces)", basePrice: 14.0, unit: 'Pieces',
        selectedVariant: "4",
        variants: [
          { label: "4", price: 14.0 },
          { label: "4", price: 28.0 },
          { label: "4", price: 90.0 },
          { label: "4", price: 90.0 },
          { label: "5", price: 15.0 },
          { label: "5", price: 30.0 },
          { label: "5", price: 98.0 },
          { label: "5", price: 98.0 },
          { label: "Custom \u2014 Galvalume", price: 0.0 },
          { label: "Custom \u2014 Aluminum", price: 0.0 },
        ],
      },
      {
        id: 'roofing-nails', name: "Roofing Nails", basePrice: 45.0, unit: 'Boxes',
        selectedVariant: "1.25",
        variants: [
          { label: "3/4", price: 40.0 },
          { label: "1.25", price: 45.0 },
          { label: "1.75", price: 50.0 },
          { label: "3/4", price: 230.0 },
          { label: "1.25", price: 230.0 },
          { label: "1.75", price: 230.0 },
        ],
      },
      { id: 'deck-nails', name: "Deck Nails", basePrice: 57.0, unit: 'Boxes' },
      { id: 'tin-tags', name: "Tin Tags", basePrice: 55.0, unit: 'Boxes' },
      { id: 'roofing-cement', name: "Modified Roofing Cement", basePrice: 50.0, unit: 'Pails' },
      { id: 'seam-tape', name: "Plywood Seam Tape", basePrice: 25.0, unit: 'Rolls' },
      { id: 'plywood', name: "Plywood (Allowance)", basePrice: 65.0, unit: 'Sheets' },
      { id: 'pipe-boot-2', name: "2", basePrice: 13.0, unit: 'Pieces' },
      { id: 'pipe-boot-3', name: "3", basePrice: 15.0, unit: 'Pieces' },
      { id: 'ridge-vent', name: "Ridge Vent", basePrice: 13.0, unit: 'Pieces' },
      { id: 'ridge-vent', name: "Ridge Vent", basePrice: 13.0, unit: 'Pieces' },
      { id: 'gooseneck', name: "Gooseneck Vent", basePrice: 35.0, unit: 'Pieces' },
      { id: 'solar-vent', name: "Solar Powered Vent", basePrice: 1500.0, unit: 'Each' },
      { id: 'skylight', name: "Skylights (Standard)", basePrice: 600.0, unit: 'Pieces' },
      { id: 'skylight-special', name: "Skylights (Special)", basePrice: 1000.0, unit: 'Pieces' },
      { id: 'gutters', name: "Gutters", basePrice: 0.0, unit: 'Linear Ft' },
    ],
  },
  {
    roofType: 'Tile',
    items: [
      {
        id: 'tile', name: "tile", basePrice: 130.0, unit: 'Squares',
        selectedVariant: "Concrete Standard \u2014 Standard Color",
        variants: [
          { label: "Concrete Standard \u2014 Standard Color", price: 130.0 },
          { label: "Concrete Standard \u2014 Color Blend", price: 140.0 },
          { label: "Concrete Standard \u2014 Slurry Coat", price: 210.0 },
          { label: "Concrete Designer \u2014 Galena", price: 260.0 },
          { label: "Clay \u2014 2-Piece Mission", price: 0.0 },
          { label: "Clay \u2014 2-Piece Monarch", price: 0.0 },
          { label: "Clay \u2014 1-Piece ", price: 0.0 },
        ],
      },
      {
        id: 'ridge-tile', name: "Ridge/Hip Tile", basePrice: 3.9, unit: 'Linear Ft',
        selectedVariant: "Concrete \u2014 Standard Color",
        variants: [
          { label: "Concrete \u2014 Standard Color", price: 3.9 },
          { label: "Concrete \u2014 Color Blend", price: 4.0 },
          { label: "Concrete \u2014 Slurry Coat", price: 4.0 },
          { label: "Concrete Designer", price: 4.0 },
          { label: "Clay (to match field tile)", price: 0.0 },
        ],
      },
      {
        id: 'rake-tile', name: "Rake Tile", basePrice: 3.9, unit: 'Linear Ft',
        selectedVariant: "Concrete \u2014 Standard Color",
        variants: [
          { label: "Concrete \u2014 Standard Color", price: 3.9 },
          { label: "Concrete \u2014 Color Blend", price: 4.0 },
          { label: "Concrete \u2014 Slurry Coat", price: 4.0 },
          { label: "Concrete Designer", price: 4.0 },
          { label: "Clay (to match field tile)", price: 0.0 },
        ],
      },
      { id: 'ridge-metal', name: "Ridge Metal (10ft pieces)", basePrice: 20.0, unit: 'Pieces' },
      {
        id: 'eave-closure', name: "Eave Closure (10ft pieces)", basePrice: 27.0, unit: 'Pieces',
        selectedVariant: "Galvalume",
        variants: [
          { label: "Galvalume", price: 27.0 },
          { label: "Aluminum", price: 55.0 },
          { label: "Copper", price: 90.0 },
        ],
      },
      {
        id: 'drip-edge', name: "Drip Edge (10ft pieces)", basePrice: 11.0, unit: 'Pieces',
        selectedVariant: "3",
        variants: [
          { label: "2", price: 10.0 },
          { label: "2", price: 20.0 },
          { label: "2", price: 30.0 },
          { label: "3", price: 11.0 },
          { label: "3", price: 22.0 },
          { label: "3", price: 70.0 },
          { label: "3", price: 90.0 },
          { label: "4", price: 13.0 },
          { label: "4", price: 26.0 },
          { label: "4", price: 90.0 },
        ],
      },
      {
        id: 'valley-metal', name: "Valley Metal", basePrice: 60.0, unit: 'Rolls',
        selectedVariant: "16",
        variants: [
          { label: "16", price: 60.0 },
          { label: "16", price: 125.0 },
          { label: "16", price: 600.0 },
          { label: "W-Style 18", price: 35.0 },
          { label: "W-Style 18", price: 70.0 },
          { label: "W-Style 18", price: 300.0 },
          { label: "W-Style 18", price: 300.0 },
        ],
      },
      {
        id: 'l-flashing', name: "L-Flashing (10ft pieces)", basePrice: 14.0, unit: 'Pieces',
        selectedVariant: "4",
        variants: [
          { label: "4", price: 14.0 },
          { label: "4", price: 28.0 },
          { label: "4", price: 90.0 },
          { label: "4", price: 90.0 },
          { label: "5", price: 15.0 },
          { label: "5", price: 30.0 },
          { label: "5", price: 98.0 },
          { label: "5", price: 98.0 },
          { label: "Custom \u2014 Galvalume", price: 0.0 },
          { label: "Custom \u2014 Aluminum", price: 0.0 },
        ],
      },
      {
        id: 'underlayment-tileseal', name: "Tile Underlayment", basePrice: 98.0, unit: 'Rolls',
        selectedVariant: "Westlake TileSeal HT (1 roll/200 sqft)",
        variants: [
          { label: "Westlake TileSeal HT (1 roll/200 sqft)", price: 98.0 },
          { label: "Flintlastic GMS Cap \u2014 hot asphalt (1 roll/100 sqft)", price: 75.0 },
          { label: "Flintlastic SA Cap \u2014 self adhered (1 roll/100 sqft)", price: 85.0 },
        ],
      },
      {
        id: 'anchor-sheet', name: "Anchor Sheet", basePrice: 115.0, unit: 'Rolls',
        selectedVariant: "Westlake SwiftAnchor Mechanically Fastened (1 roll/1000 sqft)",
        variants: [
          { label: "Westlake SwiftAnchor Mechanically Fastened (1 roll/1000 sqft)", price: 115.0 },
          { label: "#30lb Felt \u2014 hot asphalt only (1 roll/200 sqft)", price: 35.0 },
          { label: "Flintlastic SA NailBase (1 roll/1000 sqft)", price: 120.0 },
        ],
      },
      {
        id: 'mortar', name: "Mortar (${isWhite ? ", basePrice: 15.0, unit: 'Bags',
        selectedVariant: "Grey Mortar",
        variants: [
          { label: "Grey Mortar", price: 15.0 },
          { label: "White Mortar", price: 20.0 },
        ],
      },
      { id: 'oxide', name: "Oxide", basePrice: 29.0, unit: 'Units' },
      {
        id: 'roofing-nails', name: "Roofing Nails", basePrice: 45.0, unit: 'Boxes',
        selectedVariant: "1.25",
        variants: [
          { label: "3/4", price: 40.0 },
          { label: "1.25", price: 45.0 },
          { label: "1.75", price: 50.0 },
          { label: "3/4", price: 230.0 },
          { label: "1.25", price: 230.0 },
          { label: "1.75", price: 230.0 },
        ],
      },
      { id: 'deck-nails', name: "Deck Nails", basePrice: 57.0, unit: 'Boxes' },
      { id: 'tin-tags', name: "Tin Tags", basePrice: 55.0, unit: 'Boxes' },
      { id: 'roof-cement', name: "Modified Roof Cement", basePrice: 45.0, unit: 'Pails' },
      { id: 'seam-tape', name: "Plywood Seam Tape", basePrice: 25.0, unit: 'Rolls' },
      { id: 'plywood', name: "Plywood (Allowance)", basePrice: 65.0, unit: 'Sheets' },
      { id: 'lead-2', name: "2", basePrice: 13.0, unit: 'Pieces' },
      { id: 'lead-3', name: "3", basePrice: 15.0, unit: 'Pieces' },
      { id: 'gooseneck', name: "Gooseneck Vent", basePrice: 35.0, unit: 'Pieces' },
      { id: 'solar-vent', name: "Solar Powered Vent", basePrice: 1500.0, unit: 'Each' },
      { id: 'skylight', name: "Skylights (Standard)", basePrice: 600.0, unit: 'Pieces' },
      { id: 'skylight-special', name: "Skylights (Special)", basePrice: 1000.0, unit: 'Pieces' },
      { id: 'asphalt-primer', name: "Asphalt Primer", basePrice: 30.0, unit: 'Units' },
      { id: 'gutters', name: "Gutters", basePrice: 0.0, unit: 'Linear Ft' },
    ],
  },
  {
    roofType: 'Metal',
    items: [
      {
        id: 'metal-panels', name: "Metal Panels: ${config.style}", basePrice: 1.5, unit: 'Sq Ft',
        selectedVariant: "${config.style} \u2014 ${config.type === ",
        variants: [
          { label: "5V Crimp \u2014 24ga Galv Mill Finish", price: 1.5 },
          { label: "5V Crimp \u2014 24ga Galv Standard Finish", price: 2.0 },
          { label: "5V Crimp \u2014 24ga Galv Premium Finish", price: 2.25 },
          { label: "5V Crimp \u2014 .032 Prefinished Aluminum", price: 4.0 },
          { label: "5V Crimp \u2014 .040 Prefinished Aluminum", price: 5.0 },
          { label: "Snap Lock \u2014 24ga Galv Mill Finish", price: 1.75 },
          { label: "Snap Lock \u2014 24ga Galv Standard Finish", price: 2.25 },
          { label: "Snap Lock \u2014 24ga Galv Premium Finish", price: 2.5 },
          { label: "Snap Lock \u2014 .032 Prefinished Aluminum", price: 4.25 },
          { label: "Snap Lock \u2014 .040 Prefinished Aluminum", price: 5.25 },
          { label: "Mech. Seam \u2014 24ga Galv Mill Finish", price: 2.0 },
          { label: "Mech. Seam \u2014 24ga Galv Standard Finish", price: 2.5 },
          { label: "Mech. Seam \u2014 24ga Galv Premium Finish", price: 3.0 },
          { label: "Mech. Seam \u2014 .032 Prefinished Aluminum", price: 4.5 },
          { label: "Mech. Seam \u2014 .040 Prefinished Aluminum", price: 5.5 },
        ],
      },
      { id: 'bullnose-drip', name: "Bullnose Drip Edge (10ft pieces)", basePrice: 21.0, unit: 'Pieces' },
      { id: 'valley-metal', name: "Valley Metal (10ft pieces)", basePrice: 33.0, unit: 'Pieces' },
      { id: 'valley-clips', name: "Valley Clips (10ft pieces)", basePrice: 7.0, unit: 'Pieces' },
      { id: 'hip-metal', name: "Hip Metal (10ft pieces)", basePrice: 21.0, unit: 'Pieces' },
      { id: 'ridge-cap', name: "Ridge Cap (10ft pieces)", basePrice: 21.0, unit: 'Pieces' },
      { id: 'wall-flashing', name: "Wall/L-Flashing (10ft pieces)", basePrice: 21.0, unit: 'Pieces' },
      { id: 'z-flashing', name: "Z-Flashing (10ft pieces)", basePrice: 9.0, unit: 'Pieces' },
      { id: 'butyl-tape', name: "Butyl Tape (50ft rolls)", basePrice: 10.0, unit: 'Rolls' },
      { id: 'panel-starter', name: "Panel Starter (10ft pieces)", basePrice: 7.0, unit: 'Pieces' },
      { id: 'clips', name: "Panel Clips", basePrice: 0.0, unit: 'Each' },
      { id: 'pancake-screws', name: "Pancake Screws (250/bag)", basePrice: 20.0, unit: 'Bags' },
      { id: 'rivets', name: "Rivets (250/bag)", basePrice: 20.0, unit: 'Bags' },
      { id: 'caulking', name: "Caulking", basePrice: 8.0, unit: 'Tubes' },
      { id: 'paint', name: "Touch-up Paint", basePrice: 8.0, unit: 'Tubes' },
      { id: 'pipe-boots', name: "Pipe Boots", basePrice: 22.0, unit: 'Each' },
      {
        id: 'underlayment', name: "Underlayment", basePrice: 98.0, unit: 'Rolls',
        selectedVariant: "Westlake TileSeal HT ($98/roll, 1 roll/2 sqs)",
        variants: [
          { label: "#30lb Felt ($35/roll, 1 roll/sq)", price: 35.0 },
          { label: "Westlake TileSeal HT ($98/roll, 1 roll/2 sqs)", price: 98.0 },
          { label: "IR Xe by PolyStick ($59/roll, 1 roll/2 sqs)", price: 59.0 },
          { label: "VersaShield Fire Barrier ($175/roll, 1 roll/3.5 sqs)", price: 175.0 },
        ],
      },
      { id: 'versashield', name: "VersaShield Fire Barrier", basePrice: 175.0, unit: 'Rolls' },
      { id: 'tin-tags', name: "Tin Tags", basePrice: 55.0, unit: 'Boxes' },
      { id: 'deck-nails', name: "Deck Nails", basePrice: 57.0, unit: 'Boxes' },
      { id: 'plywood', name: "Plywood (Allowance)", basePrice: 65.0, unit: 'Sheets' },
      { id: 'custom-trim', name: "Custom Trim", basePrice: 35.0, unit: 'Pieces' },
      { id: 'gooseneck', name: "Gooseneck Vent", basePrice: 35.0, unit: 'Pieces' },
      { id: 'solar-vent', name: "Solar Powered Vent", basePrice: 1500.0, unit: 'Each' },
      { id: 'skylight', name: "Skylights (Standard)", basePrice: 600.0, unit: 'Pieces' },
      { id: 'skylight-special', name: "Skylights (Special)", basePrice: 1000.0, unit: 'Pieces' },
      { id: 'asphalt-primer', name: "Asphalt Primer", basePrice: 30.0, unit: 'Units' },
      { id: 'gutters', name: "Gutters", basePrice: 0.0, unit: 'Linear Ft' },
    ],
  },
  {
    roofType: 'Flat',
    items: [
      { id: 'screws-plates', name: "Screws & Plates (Metal Deck)", basePrice: 0.1, unit: 'Each' },
      { id: 'tin-tags-nails', name: "Tin Tags & Nails (Wood Deck)", basePrice: 55.0, unit: 'Boxes ea.' },
      { id: 'tectum-fasteners', name: "Tectum Fasteners", basePrice: 0.15, unit: 'Each' },
      { id: 'lowrise-foam', name: "Low-Rise Foam Adhesive", basePrice: 40.0, unit: 'Units' },
      { id: 'hot-asphalt-anchor', name: "Type IV Hot Asphalt (Anchor)", basePrice: 50.0, unit: 'Kegs (50lb)' },
      { id: 'insulation-${index}', name: "Insulation Layer ${index + 1}: ${layer.type}${desc}", basePrice: 15.0, unit: 'Pieces' },
      { id: 'hot-asphalt-ins-${index}', name: "Type IV Hot Asphalt (Insulation Layer ${index + 1})", basePrice: 50.0, unit: 'Kegs (50lb)' },
      { id: 'roofing-${index}', name: "Roofing Layer ${index + 1}: ${layer.type}${desc}", basePrice: 105.0, unit: 'Rolls' },
      { id: 'hot-asphalt-roof-${index}', name: "Type IV Hot Asphalt (Roofing Layer ${index + 1})", basePrice: 50.0, unit: 'Kegs (50lb)' },
      { id: 'drip-edge-flat', name: "Drip Edge (Flat Roof, 10ft pieces)", basePrice: 12.5, unit: 'Pieces' },
      { id: 'wood-nailer', name: "PT Wood Nailer", basePrice: 1.5, unit: 'Linear Ft' },
      { id: 'term-bar', name: "Termination Bar", basePrice: 1.0, unit: 'Linear Ft' },
      { id: 'stucco-stop', name: "Stucco Stop", basePrice: 3.5, unit: 'Linear Ft' },
      { id: 'coping', name: "Coping Metal Galvalume (10ft pieces)", basePrice: 35.0, unit: 'Pieces' },
      { id: 'cleat-coping', name: "Cleat for Coping Metal", basePrice: 3.5, unit: 'Linear Ft' },
      { id: 'cleat', name: "Cleat Metal (4", basePrice: 3.5, unit: 'Pieces (10ft)' },
      { id: 'l-flashing', name: "L-Flashing (10ft pieces)", basePrice: 14.0, unit: 'Pieces' },
      { id: 'granules', name: "Granules", basePrice: 15.0, unit: 'Buckets' },
      { id: 'mastic', name: "Modified Roof Mastic", basePrice: 45.0, unit: 'Buckets' },
      { id: 'asphalt-primer', name: "Asphalt Primer (Gallons)", basePrice: 28.0, unit: 'Gallons' },
      { id: 'cant-strip', name: "Cant Strip", basePrice: 50.0, unit: 'Bundles' },
      { id: 'drains', name: "Drains", basePrice: 250.0, unit: 'Each' },
      { id: 'drains', name: "Drains", basePrice: 250.0, unit: 'Each' },
      { id: 'scuppers', name: "Scuppers", basePrice: 200.0, unit: 'Each' },
      { id: 'scuppers', name: "Scuppers", basePrice: 200.0, unit: 'Each' },
      { id: 'pitch-pans-small', name: "Pitch Pans (Small)", basePrice: 75.0, unit: 'Each' },
      { id: 'pitch-pans-large', name: "Pitch Pans (Large)", basePrice: 125.0, unit: 'Each' },
      { id: 'ac-jacks', name: "A/C Jacks", basePrice: 150.0, unit: 'Each' },
      { id: 'ap-vents', name: "AP Vents (10", basePrice: 40.0, unit: 'Each' },
      { id: 'breather-vents', name: "Breather Vents", basePrice: 0.0, unit: 'Each' },
      { id: 'gooseneck', name: "Gooseneck Vents", basePrice: 35.0, unit: 'Each' },
      { id: 'lead-drive-pins', name: "Lead Drive Pins", basePrice: 0.0, unit: 'Boxes' },
      { id: 'skylight-flat', name: "Skylights (Standard)", basePrice: 600.0, unit: 'Pieces' },
      { id: 'skylight-special-flat', name: "Skylights (Special)", basePrice: 1000.0, unit: 'Pieces' },
      { id: 'plywood', name: "Plywood (Allowance)", basePrice: 65.0, unit: 'Sheets' },
      { id: 'gutters', name: "Gutters", basePrice: 0.0, unit: 'Linear Ft' },
      { id: 'propane', name: "Propane", basePrice: 0.0, unit: 'Tanks' },
      { id: 'mop-yarn', name: "Mop Yarn and Staples", basePrice: 0.0, unit: 'Lump Sum' },
      { id: 'smart-flashing', name: "Smart Flashing", basePrice: 0.0, unit: 'Pails/Tubes' },
    ],
  },
];

const STORAGE_KEY = 'roofmaster_pricing_v1';

export const loadPricing = (): RoofPricingConfig[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PRICING);
    const saved: RoofPricingConfig[] = JSON.parse(raw);
    // Merge saved prices over defaults (preserves new items added in code updates)
    return DEFAULT_PRICING.map(section => {
      const savedSection = saved.find(s => s.roofType === section.roofType);
      if (!savedSection) return structuredClone(section);
      return {
        ...section,
        items: section.items.map(item => {
          const si = savedSection.items.find(x => x.id === item.id);
          if (!si) return item;
          return {
            ...item,
            basePrice: si.basePrice ?? item.basePrice,
            selectedVariant: si.selectedVariant ?? item.selectedVariant,
            variants: item.variants?.map(v => {
              const sv = si.variants?.find(x => x.label === v.label);
              return sv ? { ...v, price: sv.price } : v;
            }),
          };
        }),
      };
    });
  } catch { return structuredClone(DEFAULT_PRICING); }
};

export const savePricing = (config: RoofPricingConfig[]) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));

export const getVariantPrice = (
  pricing: RoofPricingConfig[],
  roofType: string,
  itemId: string,
  variantLabel?: string
): number => {
  const section = pricing.find(s => s.roofType === roofType);
  const item = section?.items.find(i => i.id === itemId);
  if (!item) return 0;
  if (variantLabel && item.variants) {
    const v = item.variants.find(v => v.label === variantLabel);
    if (v) return v.price;
  }
  return item.basePrice;
};

// ─── PROPOSAL DEFAULTS ────────────────────────────────────────────────────────
export interface PaymentMilestone {
  label: string;
  pct: number;   // e.g. 10 for 10%
}

export interface ProposalDefaults {
  companyName: string;
  address: string;
  phone: string;
  website: string;
  licenseNumber: string;
  generalConditions: string;
  financeNote: string;
  paymentMilestones: PaymentMilestone[];
}

export const DEFAULT_PROPOSAL: ProposalDefaults = {
  companyName: 'Aastro Roofing',
  address: '159 NW 1st St\nDeerfield Beach, FL 33441',
  phone: '561-409-3280',
  website: 'www.AastroRoofing.com',
  licenseNumber: '1330967',
  generalConditions:
    'Verbal requests for additional work by the owner will be honored and charged accordingly. ' +
    'Failure to pay at substantial completion may result in charges. Permit fees included.\n\n' +
    'Guarantees are fully transferable. Aastro Roofing is not responsible for delays due to weather/acts of god. ' +
    'Driveways/gutters may be susceptible to damage during load.\n\n' +
    'Overdue balances incur interest (18%). Disputes settled via arbitration. ' +
    'Finance charge of 5% applies to all finance options.',
  financeNote: 'Finance charge of 5% applies to all finance options.',
  paymentMilestones: [
    { label: '10% Deposit',         pct: 10 },
    { label: '40% Start',           pct: 40 },
    { label: '30% Material Load',   pct: 30 },
    { label: '15% Completion',      pct: 15 },
    { label: '5% Final Inspection', pct: 5  },
  ],
};

const PROPOSAL_KEY = 'roofmaster_proposal_defaults_v1';

export const loadProposalDefaults = (): ProposalDefaults => {
  try {
    const raw = localStorage.getItem(PROPOSAL_KEY);
    if (!raw) return { ...DEFAULT_PROPOSAL, paymentMilestones: [...DEFAULT_PROPOSAL.paymentMilestones] };
    const parsed = JSON.parse(raw);
    if (!parsed.paymentMilestones) parsed.paymentMilestones = [...DEFAULT_PROPOSAL.paymentMilestones];
    return parsed;
  } catch { return { ...DEFAULT_PROPOSAL, paymentMilestones: [...DEFAULT_PROPOSAL.paymentMilestones] }; }
};

export const saveProposalDefaults = (p: ProposalDefaults) =>
  localStorage.setItem(PROPOSAL_KEY, JSON.stringify(p));