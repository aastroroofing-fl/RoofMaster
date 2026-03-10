import React, { useMemo, useState, useEffect, useRef } from 'react';
import { ReportData, MaterialItem, FlatRoofConfig, FeatureType, EdgeType, TileConfig, MetalConfig, FacetType, ShingleConfig, AnchorSheetFormula, RoofConditionEntry } from '../types';
import { calculatePolygonAreaPixels, formatNumber, getEdgeColor, calculatePathLength, getPitchMultiplier, calculateDistance, getFacetColor, calculateShingleMaterials, calculateFlatMaterials, calculateTileMaterials, calculateMetalMaterials, DEFAULT_SHINGLE_ANCHOR, getFeatureColor } from '../utils';
import { FileDown, ArrowLeft, User, MapPin, Mail, Phone, Pencil, Printer, ClipboardList, Trash2, Plus, Settings, Save, StickyNote, Ruler, HardHat, DollarSign, Users, CalendarClock, Calculator, FileText, ToggleLeft, ToggleRight } from 'lucide-react';
import { ProposalView } from './ProposalView';

interface ReportViewProps {
  data: ReportData;
  conditionEntries?: RoofConditionEntry[];
  onReset: () => void;
  onBack: () => void;
  onSave: () => void;
}

const INSULATION_ATTACHMENT_OPTIONS = [
    'Screws and plates',
    'Tectum fasteners',
    'Low rise foam adhesive',
    'Hot Tar',
    'Cold applied',
    'Loose laid'
];

const ROOFING_ATTACHMENT_OPTIONS = [
    'Loose laid',
    'Screws and plates',
    'Tin Tags with Nails',
    'Tectum-fasteners',
    'Adhesive',
    'Hot tar',
    'Cold applied',
    'Self-adhered',
    'Torch Applied'
];

// --- LABOR RATE CONSTANTS ---
const INSULATION_LABOR_MAP: Record<string, number> = {
    'Loose laid': 10,
    'Screws and plates': 20, // Mechanically Fastened
    'Tectum fasteners': 20,  // Mechanically Fastened
    'Low rise foam adhesive': 15, // Adhered
    'Cold applied': 15, // Adhered
    'Hot Tar': 20,
    // Default
    'default': 20
};

const ROOFING_LABOR_MAP: Record<string, number> = {
    'Loose laid': 5,
    'Screws and plates': 25, // Mechanically Attached
    'Tin Tags with Nails': 25,
    'Tectum-fasteners': 25,
    'Adhesive': 20, // Self Adhered / Adhesive
    'Self-adhered': 20,
    'Cold applied': 20, 
    'Hot tar': 35,
    'Torch Applied': 30,
    // Default
    'default': 25
};

const DEFAULT_FLAT_INCIDENTALS_LIST = [
    'Labor - Tear Off', 
    'Labor - Insulation', 
    'Labor - Roofing',
    'Labor - Wall Flashing', 
    'Labor - Metal Work',
    'Labor - Accessories',
    'Labor - Drains & Scuppers',
    'Permitting', 'Dump', 'Crane', 'Equipment', 
    'Scaffolding', 'Chute', 'Setup', 'A/C and Electrical', 
    'Gutters', 'Stucco', 'Plumbing', 'Safety', 'Storage', 'Utilities',
    'General Labor'
];

const DEFAULT_SHINGLE_INCIDENTALS_LIST = [
    'Labor - Tear Off',
    'Labor - Installation',
    'Permitting', 'Dump', 
    'Equipment', 'Scaffold', 'Utilities',
    'Safety', 'Setup', 'Clean Up',
    'Gutters', 'General Labor'
];

const DEFAULT_TILE_INCIDENTALS_LIST = [
    'Labor - Tear Off',
    'Labor - Installation',
    'Permitting', 'Dump', 
    'Equipment', 'Scaffold', 'Utilities',
    'Safety', 'Clean Up',
    'Gutters', 'General Labor'
];

const DEFAULT_METAL_INCIDENTALS_LIST = [
    'Labor - Tear Off',
    'Labor - Installation',
    'Permitting', 'Dump', 
    'Equipment', 'Scaffold', 'Utilities',
    'Safety', 'Clean Up',
    'Gutters', 'General Labor'
];

export const ReportView: React.FC<ReportViewProps> = ({ data, conditionEntries, onReset, onBack, onSave }) => {
  
  // -- Local State --
  const [showPreview, setShowPreview] = useState(false);
  const [reportNotes, setReportNotes] = useState("");
  
  // Markup State
  const [materialMarkup, setMaterialMarkup] = useState(60);
  const [incidentalMarkup, setIncidentalMarkup] = useState(60);
  
  // Tabs: 'report' | 'shingle-list' | 'tile-list' | 'metal-list' | 'flat-list' | 'proposal'
  const [activeTab, setActiveTab] = useState<'report' | 'shingle-list' | 'tile-list' | 'metal-list' | 'flat-list' | 'proposal'>('report');
  
  // Flat Roof Config State
  const [flatConfig, setFlatConfig] = useState<FlatRoofConfig>({
      deckType: 'Wood',
      existingThickness: '0',
      baseAttachmentType: 'Screws and Plates',
      // Initialize with default empty layers
      insulationLayers: [{ id: 'l1', type: 'Polyiso Foam', attachment: 'Screws and plates', description: '' }],
      roofingLayers: [{ id: 'r1', type: 'Cap Sheet', attachment: 'Hot tar', description: '' }, { id: 'r2', type: 'Base Sheet', attachment: 'Screws and plates', description: '' }],
  });

  // Shingle Config State (anchor sheet toggle + formula)
  const [shingleConfig, setShingleConfig] = useState<ShingleConfig>({
      anchor: { useAnchorSheet: false, sqftPerRoll: 1000, sqPerBoxNails: 15 },
  });

  // Tile Roof Config State
  const [tileConfig, setTileConfig] = useState<TileConfig>({
      style: 'Barcelona 900',
      colorGrade: 'Standard',
      colorDescription: '',
      useAnchorSheet: false,
      anchor: { useAnchorSheet: false, sqftPerRoll: 1000, sqPerBoxNails: 15 },
  });

  // Metal Roof Config State
  const [metalConfig, setMetalConfig] = useState<MetalConfig>({
      style: '5V Crimp',
      type: '24ga Galv Mill',
      color: '',
      includeVersashield: false
  });

  // Track previous attachment type to handle unit resets smartly
  const prevBaseAttachmentRef = useRef(flatConfig.baseAttachmentType);

  // Material List States
  const [shingleMaterials, setShingleMaterials] = useState<MaterialItem[]>([]);
  const [tileMaterials, setTileMaterials] = useState<MaterialItem[]>([]);
  const [metalMaterials, setMetalMaterials] = useState<MaterialItem[]>([]);
  const [flatMaterials, setFlatMaterials] = useState<MaterialItem[]>([]);
  
  // Incidentals State (Flat)
  const [flatIncidentals, setFlatIncidentals] = useState<MaterialItem[]>(() => 
    DEFAULT_FLAT_INCIDENTALS_LIST.map(name => {
        let unitPrice = 0;
        let unit = 'Lump Sum';
        let quantity = 0; 
        let category: any = 'Labor';

        // Categorize non-labor items strictly
        if (!name.startsWith('Labor -') && name !== 'General Labor') {
            category = 'Custom'; // Use 'Custom' for expenses/fees
        }
        
        if (name === 'Crane') {
            unitPrice = 2500;
            unit = 'Day';
        }

        return {
            id: crypto.randomUUID(),
            name,
            quantity,
            unit,
            category,
            unitPrice,
            requiresDescription: false
        };
    })
  );

  // Incidentals State (Shingle)
  const [shingleIncidentals, setShingleIncidentals] = useState<MaterialItem[]>(() => 
    DEFAULT_SHINGLE_INCIDENTALS_LIST.map(name => {
        let category: any = 'Labor';
        
        // Strictly categorize: Only "Labor - ..." and "General Labor" count as Labor for Man-Days
        // Everything else (Dump, Permits, Setup, Safety, Gutters) is an expense/fee (Custom)
        if (!name.startsWith('Labor -') && name !== 'General Labor') {
            category = 'Custom'; 
        }

        return {
            id: crypto.randomUUID(),
            name,
            quantity: 0,
            unit: 'Squares', // Default to squares for shingles
            category,
            unitPrice: 0,
            requiresDescription: false
        };
    })
  );

  // Incidentals State (Tile)
  const [tileIncidentals, setTileIncidentals] = useState<MaterialItem[]>(() => 
    DEFAULT_TILE_INCIDENTALS_LIST.map(name => {
        let category: any = 'Labor';
        
        if (!name.startsWith('Labor -') && name !== 'General Labor') {
            category = 'Custom'; 
        }

        return {
            id: crypto.randomUUID(),
            name,
            quantity: 0,
            unit: 'Squares', // Default to squares for tile
            category,
            unitPrice: 0,
            requiresDescription: false
        };
    })
  );

  // Incidentals State (Metal)
  const [metalIncidentals, setMetalIncidentals] = useState<MaterialItem[]>(() => 
    DEFAULT_METAL_INCIDENTALS_LIST.map(name => {
        let category: any = 'Labor';
        
        if (!name.startsWith('Labor -') && name !== 'General Labor') {
            category = 'Custom'; 
        }

        return {
            id: crypto.randomUUID(),
            name,
            quantity: 0,
            unit: 'Squares', 
            category,
            unitPrice: 0,
            requiresDescription: false
        };
    })
  );

  // Subcontractor States
  const [flatSubcontractorList, setFlatSubcontractorList] = useState<MaterialItem[]>([]);
  const [shingleSubcontractorList, setShingleSubcontractorList] = useState<MaterialItem[]>([]);
  const [tileSubcontractorList, setTileSubcontractorList] = useState<MaterialItem[]>([]);
  const [metalSubcontractorList, setMetalSubcontractorList] = useState<MaterialItem[]>([]);

  // Add Item States (Shared Inputs)
  const [newSubcontractor, setNewSubcontractor] = useState<Partial<MaterialItem>>({ 
    subcontractorName: '',
    name: '',
    userDescription: '', 
    quantity: 1, 
    unit: 'Lump Sum', 
    category: 'Labor', 
    unitPrice: 0,
    markupPercentage: 0
  });
  const [isAddingSubcontractor, setIsAddingSubcontractor] = useState(false);

  const [newMaterial, setNewMaterial] = useState<Partial<MaterialItem>>({ name: '', quantity: 1, unit: 'Pieces', category: 'Custom', unitPrice: 0 });
  const [isAddingItem, setIsAddingItem] = useState(false);

  const [newIncidental, setNewIncidental] = useState<Partial<MaterialItem>>({ name: '', quantity: 1, unit: 'Lump Sum', category: 'Labor', unitPrice: 0 });
  const [isAddingIncidental, setIsAddingIncidental] = useState(false);

  // Determine Dominant Pitch Type for Dump Pricing
  const dominantPitchedType = useMemo(() => {
      const areaByType: Record<string, number> = {};
      
      data.facets.forEach(f => {
          if (f.type !== FacetType.FLAT) {
              const area = calculatePolygonAreaPixels(f.points);
              areaByType[f.type] = (areaByType[f.type] || 0) + area;
          }
      });

      let maxType = FacetType.SHINGLE;
      let maxArea = -1;

      // Prefer explicit pitched types if available
      [FacetType.SHINGLE, FacetType.METAL, FacetType.TILE].forEach(t => {
          const area = areaByType[t] || 0;
          if (area > maxArea) {
              maxArea = area;
              maxType = t;
          }
      });
      
      // If practically no pitched area, default to Shingle
      if (maxArea <= 0) return FacetType.SHINGLE;
      
      return maxType;
  }, [data.facets]);

  const globalDumpRate = useMemo(() => {
      if (dominantPitchedType === FacetType.METAL) return 20;
      if (dominantPitchedType === FacetType.TILE) return 50;
      return 30; // Shingle and default
  }, [dominantPitchedType]);

  // Initialize Data
  useEffect(() => {
    // Initial Calc
    setShingleMaterials(calculateShingleMaterials(data, shingleConfig));
    setTileMaterials(calculateTileMaterials(data, tileConfig));
    setMetalMaterials(calculateMetalMaterials(data, metalConfig));
    // Flat materials calculated in separate useEffect dependent on config
  }, [data]);

  // Recalculate Shingle Materials when shingleConfig changes
  useEffect(() => {
      setShingleMaterials(calculateShingleMaterials(data, shingleConfig));
  }, [data, shingleConfig]);

  // Recalculate Tile Materials when config changes
  useEffect(() => {
      setTileMaterials(calculateTileMaterials(data, tileConfig));
  }, [data, tileConfig]);

  // Recalculate Metal Materials when config changes
  useEffect(() => {
      setMetalMaterials(calculateMetalMaterials(data, metalConfig));
  }, [data, metalConfig]);

  // Re-calculate Flat materials when config changes
  useEffect(() => {
      const newMaterials = calculateFlatMaterials(data, flatConfig);
      
      const baseAttachmentChanged = prevBaseAttachmentRef.current !== flatConfig.baseAttachmentType;

      setFlatMaterials(prev => {
          return newMaterials.map(nm => {
              const existing = prev.find(p => p.id === nm.id);
              if (existing) {
                  let finalUnit = existing.unit; 
                  if (nm.id === 'attachment-base' && baseAttachmentChanged) {
                      finalUnit = nm.unit;
                  }
                  return { 
                      ...nm, 
                      userDescription: existing.userDescription || nm.userDescription,
                      unitPrice: existing.unitPrice || 0,
                      unit: finalUnit
                  };
              }
              return { ...nm, unitPrice: 0 };
          });
      });

      prevBaseAttachmentRef.current = flatConfig.baseAttachmentType;
  }, [flatConfig, data]);

  // --- AUTOMATED SHINGLE INCIDENTALS ---
  useEffect(() => {
      const wasteFactor = 1 + data.suggestedWasteFactor;
      // Calculate shingle squares (Pitched Area * Waste)
      const shingleSquares = Math.ceil((data.totalAreaPitch * wasteFactor) / 100);
      
      // Default Base Tear-off is 100. If existing roof (measured) is TILE, use 120.
      const tearOffRate = dominantPitchedType === FacetType.TILE ? 120 : 100;
      const installRate = 40; // $40/sq default
      const dumpRate = globalDumpRate; // Dynamic Dump Rate
      const permitRate = 25; // $25/sq default
      const setupRate = 10; // $10/sq default

      setShingleIncidentals(prev => {
          return prev.map(item => {
              if (item.name === 'Labor - Tear Off') {
                  if (item.quantity === shingleSquares && item.unitPrice === tearOffRate) return item;
                  return { ...item, quantity: shingleSquares, unit: 'Squares', unitPrice: tearOffRate, notes: `Auto: ${shingleSquares} sqs @ $${tearOffRate}/sq` };
              }
              if (item.name === 'Labor - Installation') {
                  if (item.quantity === shingleSquares && item.unitPrice === installRate) return item;
                  return { ...item, quantity: shingleSquares, unit: 'Squares', unitPrice: installRate, notes: `Auto: ${shingleSquares} sqs @ $${installRate}/sq` };
              }
              if (item.name === 'Dump') {
                  if (item.quantity === shingleSquares && item.unitPrice === dumpRate) return item;
                  return { ...item, quantity: shingleSquares, unit: 'Squares', unitPrice: dumpRate, notes: `Auto: ${shingleSquares} sqs @ $${dumpRate}/sq` };
              }
              if (item.name === 'Permitting') {
                  if (item.quantity === shingleSquares && item.unitPrice === permitRate) return item;
                  return { ...item, quantity: shingleSquares, unit: 'Squares', unitPrice: permitRate, notes: `Auto: ${shingleSquares} sqs @ $${permitRate}/sq` };
              }
              if (item.name === 'Setup') {
                  if (item.quantity === shingleSquares && item.unitPrice === setupRate) return item;
                  return { ...item, quantity: shingleSquares, unit: 'Squares', unitPrice: setupRate, notes: `Auto: ${shingleSquares} sqs @ $${setupRate}/sq` };
              }
              return item;
          });
      });

  }, [data.totalAreaPitch, data.suggestedWasteFactor, globalDumpRate, dominantPitchedType]);

  // --- AUTOMATED TILE INCIDENTALS ---
  useEffect(() => {
      const wasteFactor = 1 + data.suggestedWasteFactor;
      // Calculate tile squares (Pitched Area * Waste)
      const tileSquares = Math.ceil((data.totalAreaPitch * wasteFactor) / 100);
      
      // Tile rates
      // Default Base Tear-off is 100. If existing roof (measured) is TILE, use 120.
      const tearOffRate = dominantPitchedType === FacetType.TILE ? 120 : 100;
      const installRate = 110; 
      const dumpRate = globalDumpRate; // Dynamic Dump Rate
      const permitRate = 25; 
      
      setTileIncidentals(prev => {
          return prev.map(item => {
              if (item.name === 'Labor - Tear Off') {
                  if (item.quantity === tileSquares && item.unitPrice === tearOffRate) return item;
                  return { ...item, quantity: tileSquares, unit: 'Squares', unitPrice: tearOffRate, notes: `Auto: ${tileSquares} sqs @ $${tearOffRate}/sq` };
              }
              if (item.name === 'Labor - Installation') {
                  if (item.quantity === tileSquares && item.unitPrice === installRate) return item;
                  return { ...item, quantity: tileSquares, unit: 'Squares', unitPrice: installRate, notes: `Auto: ${tileSquares} sqs @ $${installRate}/sq` };
              }
              if (item.name === 'Dump') {
                  if (item.quantity === tileSquares && item.unitPrice === dumpRate) return item;
                  return { ...item, quantity: tileSquares, unit: 'Squares', unitPrice: dumpRate, notes: `Auto: ${tileSquares} sqs @ $${dumpRate}/sq` };
              }
              if (item.name === 'Permitting') {
                  if (item.quantity === tileSquares && item.unitPrice === permitRate) return item;
                  return { ...item, quantity: tileSquares, unit: 'Squares', unitPrice: permitRate, notes: `Auto: ${tileSquares} sqs @ $${permitRate}/sq` };
              }
              return item;
          });
      });

  }, [data.totalAreaPitch, data.suggestedWasteFactor, globalDumpRate, dominantPitchedType]);

  // --- AUTOMATED METAL INCIDENTALS ---
  useEffect(() => {
      const wasteFactor = 1 + data.suggestedWasteFactor;
      // Calculate squares (Pitched Area * Waste)
      const metalSquares = Math.ceil((data.totalAreaPitch * wasteFactor) / 100);
      
      // Metal rates
      // Default Base Tear-off is 100. If existing roof (measured) is TILE, use 120.
      const tearOffRate = dominantPitchedType === FacetType.TILE ? 120 : 100;
      const installRate = 190; // Defaulted to $190 per square
      const dumpRate = globalDumpRate; // Dynamic Dump Rate
      const permitRate = 25; 
      
      setMetalIncidentals(prev => {
          return prev.map(item => {
              if (item.name === 'Labor - Tear Off') {
                  if (item.quantity === metalSquares && item.unitPrice === tearOffRate) return item;
                  return { ...item, quantity: metalSquares, unit: 'Squares', unitPrice: tearOffRate, notes: `Auto: ${metalSquares} sqs @ $${tearOffRate}/sq` };
              }
              if (item.name === 'Labor - Installation') {
                  if (item.quantity === metalSquares && item.unitPrice === installRate) return item;
                  return { ...item, quantity: metalSquares, unit: 'Squares', unitPrice: installRate, notes: `Auto: ${metalSquares} sqs @ $${installRate}/sq` };
              }
              if (item.name === 'Dump') {
                  if (item.quantity === metalSquares && item.unitPrice === dumpRate) return item;
                  return { ...item, quantity: metalSquares, unit: 'Squares', unitPrice: dumpRate, notes: `Auto: ${metalSquares} sqs @ $${dumpRate}/sq` };
              }
              if (item.name === 'Permitting') {
                  if (item.quantity === metalSquares && item.unitPrice === permitRate) return item;
                  return { ...item, quantity: metalSquares, unit: 'Squares', unitPrice: permitRate, notes: `Auto: ${metalSquares} sqs @ $${permitRate}/sq` };
              }
              return item;
          });
      });

  }, [data.totalAreaPitch, data.suggestedWasteFactor, globalDumpRate, dominantPitchedType]);

  // --- AUTOMATED FLAT INCIDENTAL & LABOR CALCULATION ---
  useEffect(() => {
      const thickness = parseFloat(flatConfig.existingThickness);
      const validThickness = isNaN(thickness) ? 0 : thickness;
      
      const squares = data.totalArea > 0 ? Math.ceil(data.totalArea / 100) : 0;
      
      const dumpPrice = validThickness * 30;
      const permitPrice = 25;

      const tearOffBase = 100;
      const tearOffAdd = Math.max(0, validThickness - 1) * 50;
      const tearOffRate = tearOffBase + tearOffAdd;

      let insulLaborRate = 0;
      let insulLayerCount = 0;
      flatConfig.insulationLayers.forEach(l => {
          if (l.type) { 
              const rate = INSULATION_LABOR_MAP[l.attachment] || INSULATION_LABOR_MAP['default'];
              insulLaborRate += rate;
              insulLayerCount++;
          }
      });

      let roofLaborRate = 0;
      let roofLayerCount = 0;
      flatConfig.roofingLayers.forEach(l => {
          if (l.type) {
              const rate = ROOFING_LABOR_MAP[l.attachment] || ROOFING_LABOR_MAP['default'];
              roofLaborRate += rate;
              roofLayerCount++;
          }
      });

      const getMatQty = (id: string) => flatMaterials.find(m => m.id === id)?.quantity || 0;

      const wallFlashArea = getMatQty('wall-flash-sqft');
      const wallFlashCost = 1;

      const metalQty = getMatQty('stucco-stop') + getMatQty('term-bar') + getMatQty('cleat') + getMatQty('coping') + getMatQty('l-flashing');
      const metalCost = 20;

      const accQty = getMatQty('pitch-pans') + getMatQty('skylight-flat') + getMatQty('cust-skylight-flat') + 
                     getMatQty('vent-goose') + getMatQty('vent-breather') + getMatQty('vent-all');
      const accCost = 20;

      const drainQty = getMatQty('drains') + getMatQty('scuppers');
      const drainCost = 50;

      setFlatIncidentals(prev => {
          const autoItems = [
              'Dump', 'Permitting', 
              'Labor - Tear Off', 'Labor - Insulation', 'Labor - Roofing',
              'Labor - Wall Flashing', 'Labor - Metal Work', 'Labor - Accessories', 'Labor - Drains & Scuppers'
          ];
          const currentNames = new Set(prev.map(i => i.name));
          const itemsToAdd = autoItems.filter(name => !currentNames.has(name)).map(name => ({
              id: crypto.randomUUID(),
              name,
              quantity: 0,
              unit: 'Squares', 
              category: 'Labor' as const,
              unitPrice: 0
          }));
          
          let newList = [...prev, ...itemsToAdd];

          return newList.map(item => {
              if (item.name === 'Dump') {
                  if (item.quantity === squares && item.unitPrice === dumpPrice && item.unit === 'Squares') return item;
                  return { ...item, quantity: squares, unit: 'Squares', unitPrice: dumpPrice, notes: `Auto: ${squares} sqs @ ${validThickness}" thick ($30/in)` };
              }
              if (item.name === 'Permitting') {
                  if (item.quantity === squares && item.unitPrice === permitPrice && item.unit === 'Squares') return item;
                  return { ...item, quantity: squares, unit: 'Squares', unitPrice: permitPrice, notes: `Auto: ${squares} sqs @ $25/sq` };
              }
              if (item.name === 'Labor - Tear Off') {
                   if (item.quantity === squares && item.unitPrice === tearOffRate) return item;
                   return { ...item, quantity: squares, unit: 'Squares', unitPrice: tearOffRate, notes: `Auto: Base $100 + $${tearOffAdd} (Addl. ${Math.max(0, validThickness - 1)} inches)` };
              }
              if (item.name === 'Labor - Insulation') {
                   const qty = insulLayerCount > 0 ? squares : 0;
                   if (item.quantity === qty && item.unitPrice === insulLaborRate) return item;
                   return { ...item, quantity: qty, unit: 'Squares', unitPrice: insulLaborRate, notes: `Auto: ${insulLayerCount} Layers. Sum of install rates.` };
              }
              if (item.name === 'Labor - Roofing') {
                   if (item.quantity === squares && item.unitPrice === roofLaborRate) return item;
                   return { ...item, quantity: squares, unit: 'Squares', unitPrice: roofLaborRate, notes: `Auto: ${roofLayerCount} Layers. Sum of install rates.` };
              }
              if (item.name === 'Labor - Wall Flashing') {
                  if (item.quantity === wallFlashArea && item.unitPrice === wallFlashCost) return item;
                  return { ...item, quantity: wallFlashArea, unit: 'Sq Ft', unitPrice: wallFlashCost, notes: 'Auto: $1 per Sq Ft of Wall Flashing' };
              }
              if (item.name === 'Labor - Metal Work') {
                  if (item.quantity === metalQty && item.unitPrice === metalCost) return item;
                  return { ...item, quantity: metalQty, unit: 'Pieces', unitPrice: metalCost, notes: 'Auto: $20/pc (Stucco, Term Bar, Cleat, Coping, L-Flash)' };
              }
              if (item.name === 'Labor - Accessories') {
                  if (item.quantity === accQty && item.unitPrice === accCost) return item;
                  return { ...item, quantity: accQty, unit: 'Pieces', unitPrice: accCost, notes: 'Auto: $20/pc (Pitch Pans, Skylights, Vents)' };
              }
              if (item.name === 'Labor - Drains & Scuppers') {
                  if (item.quantity === drainQty && item.unitPrice === drainCost) return item;
                  return { ...item, quantity: drainQty, unit: 'Pieces', unitPrice: drainCost, notes: 'Auto: $50/pc (Drains, Scuppers)' };
              }
              return item;
          });
      });
  }, [flatConfig, data.totalArea, flatMaterials]);

  // -- Helper: Manage Layers --
  const updateLayerCount = (field: 'insulationLayers' | 'roofingLayers', count: number) => {
    const currentList = flatConfig[field];
    if (count > currentList.length) {
        const toAdd = count - currentList.length;
        const newLayers = [...currentList];
        for(let i=0; i<toAdd; i++) {
            newLayers.push({ id: crypto.randomUUID(), type: '', attachment: '', description: '' });
        }
        setFlatConfig({ ...flatConfig, [field]: newLayers });
    } else if (count < currentList.length) {
        setFlatConfig({ ...flatConfig, [field]: currentList.slice(0, count) });
    }
  };

  const updateLayerDetail = (field: 'insulationLayers' | 'roofingLayers', index: number, key: 'type' | 'attachment' | 'description', value: string) => {
      const newLayers = [...flatConfig[field]];
      newLayers[index] = { ...newLayers[index], [key]: value };
      setFlatConfig({ ...flatConfig, [field]: newLayers });
  };


  // -- Calculate Summary Stats --
  const facetGroups: Record<string, { areaFlat: number, areaPitch: number, count: number }> = {};
  data.facets.forEach(f => {
      if (!facetGroups[f.type]) facetGroups[f.type] = { areaFlat: 0, areaPitch: 0, count: 0 };
      const pxArea = calculatePolygonAreaPixels(f.points);
      const sqFtFlat = pxArea / (data.scale * data.scale);
      const pitchMult = getPitchMultiplier(f.pitch);
      
      facetGroups[f.type].areaFlat += sqFtFlat;
      facetGroups[f.type].areaPitch += (sqFtFlat * pitchMult);
      facetGroups[f.type].count++;
  });

  const edgeGroups: Record<string, { length: number, count: number }> = {};
  data.edges.forEach(e => {
      if (!edgeGroups[e.type]) edgeGroups[e.type] = { length: 0, count: 0 };
      const pxLen = calculatePathLength(e.points);
      const ftLen = pxLen / data.scale;
      
      edgeGroups[e.type].length += ftLen;
      edgeGroups[e.type].count++;
  });
  
  const featureCounts: Record<string, number> = {};
  data.features.forEach(f => {
      featureCounts[f.type] = (featureCounts[f.type] || 0) + 1;
  });

  // -- Calculate Zoom/Framing ViewBox --
  const { viewBox, strokeWidth, fontSize } = useMemo(() => {
    const allPoints = [
        ...data.facets.flatMap(f => f.points), 
        ...data.edges.flatMap(e => e.points),
        ...data.features.map(f => f.point)
    ];
    
    if (allPoints.length === 0) {
        return { 
            viewBox: { x: 0, y: 0, width: data.imageWidth, height: data.imageHeight },
            strokeWidth: Math.max(2, data.imageWidth / 400),
            fontSize: Math.max(12, data.imageWidth / 60)
        };
    }

    const xs = allPoints.map(p => p.x);
    const ys = allPoints.map(p => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const contentW = maxX - minX;
    const contentH = maxY - minY;

    const paddingX = Math.max(contentW * 0.10, 50); 
    const paddingY = Math.max(contentH * 0.10, 50);

    const viewW = contentW + (paddingX * 2);
    const viewH = contentH + (paddingY * 2);
    
    const centerX = minX + contentW / 2;
    const centerY = minY + contentH / 2;

    const x = centerX - viewW / 2;
    const y = centerY - viewH / 2;

    const sw = Math.max(2, viewW / 250); 
    const fs = Math.max(12, viewW / 40); 

    return { 
        viewBox: { x, y, width: viewW, height: viewH },
        strokeWidth: sw,
        fontSize: fs
    };
  }, [data]);

  // Handle Printing
  const handlePrint = (e: React.MouseEvent) => {
    e.preventDefault();
    setTimeout(() => {
        window.print();
    }, 100);
  };

  // -- CSV Export ------------------------------------------------------------
  const handleCSVExport = () => {
    const rows: string[][] = [];
    rows.push(['Category', 'Name', 'Description', 'Qty', 'Unit', 'Unit Price', 'Line Total']);

    const addSection = (label: string, items: MaterialItem[]) => {
      if (items.length === 0) return;
      rows.push([`--- ${label} ---`, '', '', '', '', '', '']);
      items.forEach(item => {
        const price = item.unitPrice ?? 0;
        const total = item.quantity * price;
        rows.push([
          item.category || label,
          item.name,
          item.userDescription || item.selectedVariant || '',
          String(item.quantity),
          item.unit,
          price.toFixed(2),
          total.toFixed(2),
        ]);
      });
    };

    const addIncidentals = (label: string, items: MaterialItem[]) => {
      if (items.length === 0) return;
      rows.push([`--- ${label} (Labor / Incidentals) ---`, '', '', '', '', '', '']);
      items.forEach(item => {
        const price = item.unitPrice ?? 0;
        const total = item.quantity * price;
        rows.push([
          'Labor',
          item.name,
          item.userDescription || '',
          String(item.quantity),
          item.unit,
          price.toFixed(2),
          total.toFixed(2),
        ]);
      });
    };

    const addSubs = (label: string, items: MaterialItem[]) => {
      if (items.length === 0) return;
      rows.push([`--- ${label} (Subcontractors) ---`, '', '', '', '', '', '']);
      items.forEach(item => {
        const price = item.unitPrice ?? 0;
        const total = item.quantity * price;
        rows.push([
          'Subcontractor',
          item.subcontractorName || item.name,
          item.userDescription || item.name,
          String(item.quantity),
          item.unit,
          price.toFixed(2),
          total.toFixed(2),
        ]);
      });
    };

    // Materials
    addSection('Shingle Materials', shingleMaterials);
    addSection('Tile Materials', tileMaterials);
    addSection('Metal Materials', metalMaterials);
    addSection('Flat Materials', flatMaterials);

    // Labor / Incidentals
    addIncidentals('Shingle', shingleIncidentals);
    addIncidentals('Tile', tileIncidentals);
    addIncidentals('Metal', metalIncidentals);
    addIncidentals('Flat', flatIncidentals);

    // Subcontractors
    addSubs('Shingle', shingleSubcontractorList);
    addSubs('Tile', tileSubcontractorList);
    addSubs('Metal', metalSubcontractorList);
    addSubs('Flat', flatSubcontractorList);

    // Summary
    rows.push([]);
    rows.push(['', '', '', '', '', 'GRAND TOTAL', grandTotal.toFixed(2)]);

    // Build CSV string
    const csvContent = rows.map(row =>
      row.map(cell => {
        const escaped = String(cell).replace(/"/g, '""');
        return `"${escaped}"`;
      }).join(',')
    ).join('\n');

    // Download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const customerName = data.customer?.name?.replace(/[^a-zA-Z0-9]/g, '_') || 'project';
    link.download = `${customerName}_materials_${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Generic Material List Handlers
  const getActiveList = () => {
      if (activeTab === 'shingle-list') return shingleMaterials;
      if (activeTab === 'tile-list') return tileMaterials;
      if (activeTab === 'metal-list') return metalMaterials;
      return flatMaterials;
  };
  
  const setActiveList = (list: MaterialItem[]) => {
      if (activeTab === 'shingle-list') setShingleMaterials(list);
      else if (activeTab === 'tile-list') setTileMaterials(list);
      else if (activeTab === 'metal-list') setMetalMaterials(list);
      else setFlatMaterials(list);
  };

  const handleQuantityChange = (id: string, newQty: number) => {
    setActiveList(getActiveList().map(m => m.id === id ? { ...m, quantity: newQty } : m));
  };
  
  const handleNameChange = (id: string, newName: string) => {
    setActiveList(getActiveList().map(m => m.id === id ? { ...m, name: newName } : m));
  };
  
  const handleUserDescriptionChange = (id: string, desc: string) => {
      setActiveList(getActiveList().map(m => m.id === id ? { ...m, userDescription: desc } : m));
  };
  
  const handleUnitChange = (id: string, newUnit: string) => {
      setActiveList(getActiveList().map(m => m.id === id ? { ...m, unit: newUnit } : m));
  };

  const handleUnitPriceChange = (id: string, price: number) => {
      setActiveList(getActiveList().map(m => m.id === id ? { ...m, unitPrice: price } : m));
  };

  const handleDeleteItem = (id: string) => {
    setActiveList(getActiveList().filter(m => m.id !== id));
  };

  const handleAddItem = () => {
    if (!newMaterial.name) return;
    const item: MaterialItem = {
      id: crypto.randomUUID(),
      name: newMaterial.name || 'New Item',
      quantity: newMaterial.quantity || 1,
      unit: newMaterial.unit || 'Pieces',
      category: (newMaterial.category as any) || 'Custom',
      notes: newMaterial.notes,
      unitPrice: newMaterial.unitPrice || 0
    };
    setActiveList([...getActiveList(), item]);
    setNewMaterial({ name: '', quantity: 1, unit: 'Pieces', category: 'Custom', unitPrice: 0 });
    setIsAddingItem(false);
  };

  // --- Incidentals Handlers ---
  const getActiveIncidentals = () => {
      if (activeTab === 'shingle-list') return shingleIncidentals;
      if (activeTab === 'tile-list') return tileIncidentals;
      if (activeTab === 'metal-list') return metalIncidentals;
      return flatIncidentals;
  };
  
  const setActiveIncidentals = (list: MaterialItem[]) => {
      if (activeTab === 'shingle-list') setShingleIncidentals(list);
      else if (activeTab === 'tile-list') setTileIncidentals(list);
      else if (activeTab === 'metal-list') setMetalIncidentals(list);
      else setFlatIncidentals(list);
  };

  const handleIncidentalChange = (id: string, field: keyof MaterialItem, value: any) => {
    setActiveIncidentals(getActiveIncidentals().map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleDeleteIncidental = (id: string) => {
    setActiveIncidentals(getActiveIncidentals().filter(item => item.id !== id));
  };

  const handleAddIncidental = () => {
     if (!newIncidental.name) return;
     const item: MaterialItem = {
        id: crypto.randomUUID(),
        name: newIncidental.name,
        quantity: newIncidental.quantity || 1,
        unit: newIncidental.unit || 'Lump Sum',
        category: 'Labor',
        unitPrice: newIncidental.unitPrice || 0
     };
     setActiveIncidentals([...getActiveIncidentals(), item]);
     setNewIncidental({ name: '', quantity: 1, unit: 'Lump Sum', category: 'Labor', unitPrice: 0 });
     setIsAddingIncidental(false);
  };

  // --- Subcontractor Handlers ---
  const getActiveSubcontractors = () => {
      if (activeTab === 'shingle-list') return shingleSubcontractorList;
      if (activeTab === 'tile-list') return tileSubcontractorList;
      if (activeTab === 'metal-list') return metalSubcontractorList;
      return flatSubcontractorList;
  };
  
  const setActiveSubcontractors = (list: MaterialItem[]) => {
      if (activeTab === 'shingle-list') setShingleSubcontractorList(list);
      else if (activeTab === 'tile-list') setTileSubcontractorList(list);
      else if (activeTab === 'metal-list') setMetalSubcontractorList(list);
      else setFlatSubcontractorList(list);
  };

  const handleSubcontractorChange = (id: string, field: keyof MaterialItem, value: any) => {
    setActiveSubcontractors(getActiveSubcontractors().map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleDeleteSubcontractor = (id: string) => {
    setActiveSubcontractors(getActiveSubcontractors().filter(item => item.id !== id));
  };

  const handleAddSubcontractor = () => {
    if (!newSubcontractor.name) return;
    const item: MaterialItem = {
        id: crypto.randomUUID(),
        name: newSubcontractor.name, // Item/Service Name
        subcontractorName: newSubcontractor.subcontractorName,
        userDescription: newSubcontractor.userDescription,
        quantity: newSubcontractor.quantity || 1,
        unit: newSubcontractor.unit || 'Lump Sum',
        category: 'Labor',
        unitPrice: newSubcontractor.unitPrice || 0, // Cost
        markupPercentage: newSubcontractor.markupPercentage || 0,
        requiresDescription: true 
    };
    setActiveSubcontractors([...getActiveSubcontractors(), item]);
    setNewSubcontractor({ subcontractorName: '', name: '', userDescription: '', quantity: 1, unit: 'Lump Sum', category: 'Labor', unitPrice: 0, markupPercentage: 0 });
    setIsAddingSubcontractor(false);
  };


  const formatCurrency = (val: number) => {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  // Calculate Totals
  const calculateTotals = () => {
      const materials = getActiveList();
      const materialSubtotal = materials.reduce((acc, item) => acc + (item.quantity * (item.unitPrice || 0)), 0);
      const materialTax = materialSubtotal * 0.07;
      const materialCost = materialSubtotal + materialTax; // Cost + Tax
      const materialMarkupAmount = materialCost * (materialMarkup / 100);
      const materialFinalTotal = materialCost + materialMarkupAmount;
      
      let incidentalSubtotal = 0;
      let incidentalMarkupAmount = 0;
      let incidentalFinalTotal = 0;

      let subcontractorSubtotal = 0;

      if (activeTab !== 'report') {
        const incidentals = getActiveIncidentals();
        incidentalSubtotal = incidentals.reduce((acc, item) => acc + (item.quantity * (item.unitPrice || 0)), 0);
        incidentalMarkupAmount = incidentalSubtotal * (incidentalMarkup / 100);
        incidentalFinalTotal = incidentalSubtotal + incidentalMarkupAmount;

        const subs = getActiveSubcontractors();
        subcontractorSubtotal = subs.reduce((acc, item) => {
            const cost = item.unitPrice || 0;
            const markup = item.markupPercentage || 0;
            const totalPerUnit = cost * (1 + markup / 100);
            return acc + (item.quantity * totalPerUnit);
        }, 0);
      }

      // Grand Total: (Materials) + Incidentals + Subcontractors
      const grandTotal = materialFinalTotal + incidentalFinalTotal + subcontractorSubtotal;
      
      return { 
          materialSubtotal, materialTax, materialCost, materialMarkupAmount, materialFinalTotal,
          incidentalSubtotal, incidentalMarkupAmount, incidentalFinalTotal,
          subcontractorSubtotal, grandTotal 
      };
  };

  const { 
      materialSubtotal, materialTax, materialCost, materialMarkupAmount, materialFinalTotal,
      incidentalSubtotal, incidentalMarkupAmount, incidentalFinalTotal,
      subcontractorSubtotal, grandTotal 
  } = calculateTotals();

  // --- Labor Stats Calculation ---
  const laborStats = useMemo(() => {
    // 1. Get Labor items from main Material List
    const mainListLabor = getActiveList().filter(i => i.category === 'Labor');
    const mainListLaborTotal = mainListLabor.reduce((acc, item) => acc + (item.quantity * (item.unitPrice || 0)), 0);

    // 2. Incidentals (Strictly filter for Labor category)
    let incLabor = 0;
    if (activeTab !== 'report') {
        const activeIncidentals = getActiveIncidentals();
        incLabor = activeIncidentals
            .filter(i => i.category === 'Labor')
            .reduce((acc, item) => acc + (item.quantity * (item.unitPrice || 0)), 0);
    }
    
    // 3. Subcontractors (Assuming all are Labor if present)
    const subLabor = (activeTab !== 'report') ? subcontractorSubtotal : 0;

    const totalLaborCost = mainListLaborTotal + incLabor + subLabor;
    
    // Man Days = Cost / 300
    const manDays = totalLaborCost > 0 ? totalLaborCost / 300 : 0;
    
    // Crew Days = Man Days / 10
    const crewDays = manDays / 10;

    return { totalLaborCost, manDays, crewDays };

  }, [getActiveList, getActiveIncidentals, subcontractorSubtotal, activeTab]);


  // Determine styles based on mode
  const isLightMode = showPreview;
  
  // Outer container
  const containerClass = "h-screen bg-slate-900 text-slate-100 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent print:bg-white print:overflow-visible print:h-auto pb-32 print:pb-0";

  // Use landscape dimensions for preview: 11in width, 8.5in height
  const wrapperClass = isLightMode 
    ? "w-[11in] mx-auto bg-white text-black p-[0.4in] shadow-2xl my-8 min-h-[8.5in] transition-all duration-300 print:w-full print:shadow-none print:m-0 print:p-0"
    : "max-w-6xl mx-auto p-8 space-y-8 transition-all duration-300";

  const textPrimary = isLightMode ? "text-black" : "text-white";
  const textSecondary = isLightMode ? "text-slate-600" : "text-slate-400";
  const textAccent = isLightMode ? "text-blue-600" : "text-blue-400";
  const cardBg = isLightMode ? "bg-white border-slate-200" : "bg-slate-800 border-slate-700";
  const borderColor = isLightMode ? "border-slate-200" : "border-slate-700";
  const footerBg = isLightMode ? "bg-slate-50" : "bg-slate-800/50";

  // Shared Customer Info Renderer
  const renderCustomerInfo = (compact: boolean) => (
      <div className={`rounded-xl p-5 border ${cardBg} ${compact ? 'h-full' : 'mb-8'}`}>
          <h2 className={`text-base font-bold ${textPrimary} mb-3 flex items-center`}>
              <User size={18} className={`mr-2 ${textAccent}`} /> Customer Information
          </h2>
          <div className={`grid ${compact ? 'grid-cols-1 gap-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6'}`}>
              <div>
                  <span className={`text-[10px] ${textSecondary} uppercase tracking-wider block mb-0.5`}>Name</span>
                  <span className={`${textPrimary} font-medium text-sm`}>{data.customer.name}</span>
              </div>
              <div>
                  <span className={`text-[10px] ${textSecondary} uppercase tracking-wider block mb-0.5`}>Address</span>
                  <span className={`${textPrimary} font-medium text-sm flex items-center`}>
                      <MapPin size={12} className="mr-1 text-slate-500" /> {data.customer.address}
                  </span>
              </div>
              {(data.customer.email || !compact) && (
                  <div>
                      <span className={`text-[10px] ${textSecondary} uppercase tracking-wider block mb-0.5`}>Email</span>
                      <span className={`${textPrimary} font-medium text-sm flex items-center truncate`}>
                          <Mail size={12} className="mr-1 text-slate-500" /> {data.customer.email || '-'}
                      </span>
                  </div>
              )}
              {(data.customer.phone || !compact) && (
                  <div>
                      <span className={`text-[10px] ${textSecondary} uppercase tracking-wider block mb-0.5`}>Phone</span>
                      <span className={`${textPrimary} font-medium text-sm flex items-center`}>
                          <Phone size={12} className="mr-1 text-slate-500" /> {data.customer.phone || '-'}
                      </span>
                  </div>
              )}
          </div>

          {/* Notes Section - Placed inside Customer Info */}
          <div className="mt-4 pt-3 border-t border-slate-200/50">
               <h3 className={`text-[10px] font-bold uppercase ${textSecondary} mb-2 flex items-center`}>
                   <StickyNote size={12} className="mr-1" /> Notes
               </h3>
               {showPreview ? (
                   <div className={`text-sm ${textPrimary} min-h-[3rem] whitespace-pre-wrap`}>
                       {reportNotes || "No notes added."}
                   </div>
               ) : (
                   <textarea
                       className={`w-full text-sm border rounded p-2 ${cardBg} ${textPrimary} focus:ring-1 focus:ring-blue-500 outline-none resize-none`}
                       rows={3}
                       placeholder="Enter project notes here..."
                       value={reportNotes}
                       onChange={(e) => setReportNotes(e.target.value)}
                   />
               )}
          </div>
      </div>
  );

  return (
    <div id="report-container" className={containerClass}>
      {/* Print Styles */}
      <style>{`
        @media print {
            @page {
                size: ${activeTab === 'proposal' ? 'portrait' : 'landscape'}; 
                margin: ${activeTab === 'proposal' ? '0' : '0.25in'};
            }
            body, html, #root {
                height: auto !important;
                overflow: visible !important;
                background-color: white !important;
            }
            #report-container {
                height: auto !important;
                overflow: visible !important;
                display: block !important;
                background-color: white !important;
            }
            .no-print {
                display: none !important;
            }
            #printable-report, #proposal-document {
                margin: 0 !important;
                padding: ${activeTab === 'proposal' ? '0.5in' : '0'} !important;
                box-shadow: none !important;
                width: 100% !important;
                max-width: none !important;
                min-height: auto !important;
                background: white !important;
                color: black !important;
            }
            .break-inside-avoid {
                break-inside: avoid;
            }
            .page-break {
                page-break-before: always;
            }
            /* Force text to black for printing */
            * {
                color: black !important;
                border-color: #e2e8f0 !important;
            }
            .print\\:block { display: block !important; }
            .print\\:hidden { display: none !important; }
            svg text { fill: black !important; text-shadow: none !important; }
            img, svg { print-color-adjust: exact; }
        }
      `}</style>

      {/* Toolbar */}
      <div className="sticky top-0 z-50 bg-slate-800/95 backdrop-blur border-b border-slate-700 p-4 flex flex-col md:flex-row items-center justify-between gap-4 no-print shadow-md">
         <div className="flex items-center gap-4 flex-wrap">
             <h1 className="text-xl font-bold text-white hidden md:block">Report Viewer</h1>
             
             {/* Mode Toggle */}
             {activeTab !== 'proposal' && (
                <div className="flex bg-slate-700/50 rounded-lg p-1 border border-slate-600">
                    <button 
                        onClick={() => setShowPreview(false)}
                        className={`px-3 py-1.5 rounded text-sm font-medium transition-all ${!showPreview ? 'bg-slate-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                    >
                        Edit
                    </button>
                    <button 
                            onClick={() => setShowPreview(true)}
                            className={`px-3 py-1.5 rounded text-sm font-medium transition-all ${showPreview ? 'bg-slate-100 text-slate-900 shadow-sm' : 'text-slate-400 hover:text-white'}`}
                    >
                        Preview
                    </button>
                </div>
             )}

             {/* Tab Toggle */}
             <div className="flex bg-slate-700/50 rounded-lg p-1 border border-slate-600 ml-4 overflow-x-auto">
                <button 
                    onClick={() => setActiveTab('report')}
                    className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'report' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                >
                    Measurements
                </button>
                <button 
                    onClick={() => setActiveTab('shingle-list')}
                    className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'shingle-list' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                >
                    Shingle Order
                </button>
                <button 
                    onClick={() => setActiveTab('tile-list')}
                    className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'tile-list' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                >
                    Tile Order
                </button>
                <button 
                    onClick={() => setActiveTab('metal-list')}
                    className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'metal-list' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                >
                    Metal Order
                </button>
                <button 
                    onClick={() => setActiveTab('flat-list')}
                    className={`px-3 py-1.5 rounded text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'flat-list' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                >
                    Flat Order
                </button>
                <button 
                    onClick={() => setActiveTab('proposal')}
                    className={`px-3 py-1.5 rounded text-sm font-bold transition-all whitespace-nowrap flex items-center ${activeTab === 'proposal' ? 'bg-emerald-600 text-white shadow-sm' : 'text-emerald-400 hover:text-emerald-300'}`}
                >
                    <FileText size={14} className="mr-1" /> Proposal
                </button>
             </div>
         </div>

         <div className="flex items-center gap-3">
             <button onClick={onBack} className="text-slate-400 hover:text-white px-3 py-1.5 text-sm flex items-center transition-colors">
                <ArrowLeft size={16} className="mr-1"/> <span className="hidden sm:inline">Back</span>
             </button>
             <button onClick={onReset} className="text-slate-400 hover:text-white px-3 py-1.5 text-sm flex items-center transition-colors">
                <FileDown size={16} className="mr-1"/> <span className="hidden sm:inline">New Project</span>
             </button>
             <div className="h-6 w-px bg-slate-600 mx-2 hidden sm:block"></div>
             
             {/* SAVE BUTTON */}
             <button 
                onClick={onSave}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg font-bold shadow-lg shadow-emerald-900/20 flex items-center transition-transform hover:scale-105 cursor-pointer z-50"
             >
                <Save size={18} className="mr-2" />
                Save
             </button>

             {activeTab !== 'proposal' && (
                <button 
                    type="button"
                    onClick={handlePrint} 
                    className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg font-bold shadow-lg shadow-blue-900/20 flex items-center transition-transform hover:scale-105 cursor-pointer z-50"
                >
                    <Printer size={18} className="mr-2" /> 
                    Print
                </button>
             )}
             {activeTab !== 'proposal' && (
                <button 
                    type="button"
                    onClick={handleCSVExport} 
                    className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-lg font-bold shadow-lg shadow-amber-900/20 flex items-center transition-transform hover:scale-105 cursor-pointer z-50"
                >
                    <ClipboardList size={18} className="mr-2" /> 
                    <span className="hidden sm:inline">CSV</span>
                </button>
             )}
         </div>
      </div>

      {activeTab === 'proposal' ? (
          <ProposalView 
             data={data}
             flatMaterials={flatMaterials}
             shingleMaterials={shingleMaterials}
             tileMaterials={tileMaterials}
             metalMaterials={metalMaterials}
             flatIncidentals={flatIncidentals}
             shingleIncidentals={shingleIncidentals}
             tileIncidentals={tileIncidentals}
             metalIncidentals={metalIncidentals}
             flatSubs={flatSubcontractorList}
             shingleSubs={shingleSubcontractorList}
             tileSubs={tileSubcontractorList}
             metalSubs={metalSubcontractorList}
             materialMarkup={materialMarkup}
             incidentalMarkup={incidentalMarkup}
             conditionEntries={conditionEntries}
          />
      ) : (
      /* Printable Area */
      <div id="printable-report" className={wrapperClass}>
        
        {/* Header */}
        <div className={`flex justify-between items-end pb-4 border-b ${borderColor} mb-6`}>
            <div>
                <h1 className={`text-2xl font-bold ${textPrimary} mb-0`}>
                    {activeTab === 'report' && "Roof Measurement Report"}
                    {activeTab === 'shingle-list' && "Shingle Material Order"}
                    {activeTab === 'tile-list' && "Tile Material Order"}
                    {activeTab === 'metal-list' && "Metal Roof Order"}
                    {activeTab === 'flat-list' && "Flat Roof Material Order"}
                </h1>
                <p className={`${textSecondary} text-xs mt-1`}>Generated by RoofMaster AI   {new Date().toLocaleDateString()}</p>
            </div>
            <div className={`text-right ${textSecondary} text-xs hidden sm:block`}>
                Professional Estimate<br/>
                Ref: {data.customer.name.split(' ')[0]}-{Date.now().toString().slice(-4)}
            </div>
        </div>

        {/* --- REPORT VIEW CONTENT (LANDSCAPE GRID) --- */}
        {activeTab === 'report' ? (
            <div className="grid grid-cols-12 gap-6 h-full min-h-[600px]">
                
                {/* Left Col: Customer Info + Stats (Span 4) */}
                <div className="col-span-12 md:col-span-4 flex flex-col gap-6">
                    {/* Compact Customer Info with Notes */}
                    {renderCustomerInfo(true)}

                    {/* Simplified Measurements List (Replaces Old Stats Block) */}
                    <div className={`border ${cardBg} rounded-xl p-5`}>
                        <h3 className={`text-base font-bold ${textPrimary} mb-4 flex items-center`}>
                            <Ruler size={18} className={`mr-2 ${textAccent}`} /> Measurements
                        </h3>
                        <div className="space-y-3">
                             {/* Areas */}
                             {data.totalArea > 0 && (
                                <div className="flex justify-between items-center border-b border-slate-200/50 pb-2 border-dotted">
                                    <span className={`${textSecondary} text-sm`}>Flat Roof Area</span>
                                    <span className={`${textPrimary} font-bold font-mono text-sm`}>{formatNumber(data.totalArea)} sq ft</span>
                                </div>
                             )}
                             {data.totalAreaPitch > 0 && (
                                <div className="flex justify-between items-center border-b border-slate-200/50 pb-2 border-dotted">
                                    <span className={`${textSecondary} text-sm`}>Pitched Roof Area</span>
                                    <span className={`${textPrimary} font-bold font-mono text-sm`}>{formatNumber(data.totalAreaPitch)} sq ft</span>
                                </div>
                             )}
                             
                             {/* Total Squares */}
                              <div className="flex justify-between items-center border-b border-slate-200/50 pb-2 border-dotted">
                                    <span className={`${textSecondary} text-sm`}>Total Squares</span>
                                    <span className={`${textPrimary} font-bold font-mono text-sm`}>{formatNumber((data.totalArea + data.totalAreaPitch)/100)}</span>
                                </div>
                             
                             {/* Edges */}
                             {Object.entries(edgeGroups).map(([type, stats]) => (
                                <div key={type} className="flex justify-between items-center border-b border-slate-200/50 pb-2 border-dotted">
                                    <div className="flex items-center">
                                        <div className="w-2 h-2 rounded-full mr-2 shrink-0" style={{backgroundColor: getEdgeColor(type)}}></div>
                                        <span className={`${textSecondary} text-sm truncate`}>{type}</span>
                                    </div>
                                    <span className={`${textPrimary} font-bold font-mono text-sm whitespace-nowrap`}>{formatNumber(stats.length)}'</span>
                                </div>
                             ))}

                             {/* Features */}
                             {Object.entries(featureCounts).map(([type, count]) => (
                                <div key={type} className="flex justify-between items-center border-b border-slate-200/50 pb-2 border-dotted">
                                     <div className="flex items-center">
                                        <div className="w-2 h-2 rounded-full mr-2 shrink-0" style={{backgroundColor: getFeatureColor(type as FeatureType)}}></div>
                                        <span className={`${textSecondary} text-sm truncate`}>{type}</span>
                                    </div>
                                    <span className={`${textPrimary} font-bold font-mono text-sm`}>{count}</span>
                                </div>
                             ))}
                             
                             {/* Waste Factor */}
                             <div className="flex justify-between items-center pt-1">
                                 <span className={`${textSecondary} text-xs uppercase font-bold`}>Waste Factor</span>
                                 <span className={`${textPrimary} font-bold font-mono text-sm`}>{(data.suggestedWasteFactor * 100).toFixed(0)}%</span>
                             </div>
                        </div>
                    </div>
                </div>

                {/* Right Col: Map Drawing (Span 8) */}
                <div className="col-span-12 md:col-span-8 flex flex-col">
                    <div className={`border ${borderColor} rounded-xl overflow-hidden bg-white flex-1 relative shadow-inner print:shadow-none print:border-0 h-full`}>
                        <svg 
                            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
                            className="w-full h-full absolute inset-0 pointer-events-none z-10"
                            preserveAspectRatio="xMidYMid meet"
                        >
                            {/* Facets */}
                            {data.facets.map(f => (
                                <g key={f.id}>
                                    <polygon 
                                        points={f.points.map(p => `${p.x},${p.y}`).join(' ')}
                                        fill={getFacetColor(f.type)}
                                        stroke={getFacetColor(f.type).replace('0.3', '1').replace('0.4', '1').replace('0.5', '1')}
                                        strokeWidth={strokeWidth}
                                    />
                                    {/* Pitch Label */}
                                    <text 
                                        x={f.points.reduce((acc, p) => acc + p.x, 0) / f.points.length} 
                                        y={f.points.reduce((acc, p) => acc + p.y, 0) / f.points.length} 
                                        fill="black"
                                        stroke="white"
                                        strokeWidth={strokeWidth * 0.2} 
                                        fontSize={fontSize}
                                        fontWeight="bold"
                                        textAnchor="middle"
                                    >
                                        {f.pitch}/12
                                    </text>
                                </g>
                            ))}
                            {/* Edges */}
                            {data.edges.map(e => (
                                <g key={e.id}>
                                    <polyline 
                                        points={e.points.map(p => `${p.x},${p.y}`).join(' ')}
                                        fill="none"
                                        stroke={getEdgeColor(e.type)}
                                        strokeWidth={strokeWidth * 1.5}
                                        strokeLinecap="round"
                                    />
                                        {/* Edge Labels */}
                                    {e.points.map((p, i) => {
                                        if (i === e.points.length - 1) return null;
                                        const pNext = e.points[i+1];
                                        const midX = (p.x + pNext.x) / 2;
                                        const midY = (p.y + pNext.y) / 2;
                                        const dist = calculateDistance(p, pNext) / data.scale;
                                        return (
                                            <text 
                                                key={i}
                                                x={midX} 
                                                y={midY} 
                                                dy={-fontSize/2} 
                                                textAnchor="middle" 
                                                fill="black" 
                                                stroke="white"
                                                strokeWidth={strokeWidth * 0.2}
                                                fontSize={fontSize * 0.8}
                                                fontWeight="bold"
                                            >
                                                {dist.toFixed(0)}'
                                            </text>
                                        );
                                    })}
                                </g>
                            ))}
                            {/* Features */}
                            {data.features.map(f => {
                                const color = getFeatureColor(f.type);
                                const r = strokeWidth * 3; 
                                return (
                                    <g key={f.id} transform={`translate(${f.point.x}, ${f.point.y})`}>
                                        <circle 
                                            r={r} 
                                            fill={color} 
                                            stroke="black" 
                                            strokeWidth={strokeWidth * 0.5}
                                            opacity={0.9}
                                        />
                                        {f.type === FeatureType.DRAIN && (
                                            <g stroke="black" strokeWidth={strokeWidth * 0.5}>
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
                        </svg>
                    </div>
                </div>
            </div>
        ) : (
            // --- MATERIAL LISTS (VERTICAL FLOW) ---
            <>
                {renderCustomerInfo(false)}

                <div className="space-y-6">
                    <div className={`border ${cardBg} rounded-xl overflow-hidden`}>
                        
                        {/* Header */}
                        <div className={`px-6 py-4 border-b ${borderColor} bg-slate-50/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 break-inside-avoid`}>
                            <h3 className={`font-semibold ${textPrimary} flex items-center`}>
                                <ClipboardList size={18} className="mr-2 text-blue-500" />
                                {activeTab === 'shingle-list' && 'Shingle Order List'}
                                {activeTab === 'tile-list' && 'Tile Order List'}
                                {activeTab === 'metal-list' && 'Metal Roof Order List'}
                                {activeTab === 'flat-list' && 'Flat Roof Order List'}
                            </h3>
                            {(activeTab === 'shingle-list' || activeTab === 'tile-list' || activeTab === 'metal-list') && (
                                <span className="text-xs text-slate-500">
                                    Excluding Flat/0-Slope Areas   {(data.suggestedWasteFactor*100).toFixed(0)}% Waste
                                </span>
                            )}
                        </div>

                        {/* SHINGLE ANCHOR SHEET CONFIG */}
                        {activeTab === 'shingle-list' && !showPreview && (
                            <div className={`p-4 md:p-6 border-b ${borderColor} bg-slate-50/5`}>
                                <h4 className={`text-sm font-bold uppercase ${textSecondary} mb-4 flex items-center`}>
                                    <Settings size={14} className="mr-2"/> Anchor Sheet -- Optional
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-2`}>Anchor Sheet</label>
                                        <button
                                            onClick={() => setShingleConfig(prev => ({ anchor: { ...prev.anchor, useAnchorSheet: !prev.anchor.useAnchorSheet } }))}
                                            className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-medium border w-full transition-colors ${
                                                shingleConfig.anchor.useAnchorSheet
                                                    ? 'bg-blue-600 border-blue-600 text-white'
                                                    : `${cardBg} ${borderColor} ${textSecondary}`
                                            }`}
                                        >
                                            <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${shingleConfig.anchor.useAnchorSheet ? 'border-white' : 'border-slate-500'}`}>
                                                {shingleConfig.anchor.useAnchorSheet && <div className="w-2 h-2 bg-white rounded-sm"/>}
                                            </div>
                                            {shingleConfig.anchor.useAnchorSheet ? 'Anchor Sheet: ON' : 'Anchor Sheet: OFF'}
                                        </button>
                                    </div>
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Sqft per Roll</label>
                                        <input type="number" min="1" step="1"
                                            value={shingleConfig.anchor.sqftPerRoll}
                                            onChange={(e) => setShingleConfig(prev => ({ anchor: { ...prev.anchor, sqftPerRoll: parseInt(e.target.value) || 1000 } }))}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        />
                                        <p className="text-[10px] text-slate-500 mt-1 italic">1 roll covers this many sqft</p>
                                    </div>
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Sqs per Box (Nails/Tags)</label>
                                        <input type="number" min="1" step="1"
                                            value={shingleConfig.anchor.sqPerBoxNails}
                                            onChange={(e) => setShingleConfig(prev => ({ anchor: { ...prev.anchor, sqPerBoxNails: parseInt(e.target.value) || 15 } }))}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        />
                                        <p className="text-[10px] text-slate-500 mt-1 italic">1 box nails + 1 box tin tags per X sqs</p>
                                    </div>
                                    <div className={`text-xs ${textSecondary} leading-relaxed`}>
                                        {shingleConfig.anchor.useAnchorSheet
                                            ? <span className="text-blue-400">Anchor sheet active -- qty = sqft   {shingleConfig.anchor.sqftPerRoll}</span>
                                            : <span className="text-slate-500">Toggle ON to add anchor sheet to shingle list</span>}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TILE ROOF CONFIGURATION INPUTS */}
                        {activeTab === 'tile-list' && !showPreview && (
                            <div className={`p-4 md:p-6 border-b ${borderColor} bg-slate-50/5`}>
                                <h4 className={`text-sm font-bold uppercase ${textSecondary} mb-4 flex items-center`}>
                                    <Settings size={14} className="mr-2"/> Tile Selection
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {/* Style Selection */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Tile Style</label>
                                        <select 
                                            value={tileConfig.style}
                                            onChange={(e) => setTileConfig({...tileConfig, style: e.target.value as any})}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        >
                                            <option value="Barcelona 900">Barcelona 900 ($130/sq)</option>
                                            <option value="Villa 900">Villa 900 ($130/sq)</option>
                                            <option value="Estate">Estate ($130/sq)</option>
                                            <option value="Saxony 900 Slate">Saxony 900 Slate ($130/sq)</option>
                                            <option value="Saxony 900 Split-Shake">Saxony 900 Split-Shake ($130/sq)</option>
                                            <option value="Plantation">Plantation ($130/sq)</option>
                                            <option value="Galena">Galena - Premium ($260/sq)</option>
                                        </select>
                                    </div>

                                    {/* Color Grade */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Color Grade</label>
                                        <select 
                                            value={tileConfig.colorGrade}
                                            onChange={(e) => setTileConfig({...tileConfig, colorGrade: e.target.value as any})}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                            disabled={tileConfig.style === 'Galena'}
                                        >
                                            <option value="Standard">Standard (No extra cost)</option>
                                            <option value="Premium">Premium Color (+$10/sq)</option>
                                            <option value="Slurry Coat">Slurry Coat (+$80/sq)</option>
                                        </select>
                                    </div>

                                    {/* Color Description */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Color Description</label>
                                        <input 
                                            type="text" 
                                            placeholder="e.g. White, Terracotta..."
                                            value={tileConfig.colorDescription}
                                            onChange={(e) => setTileConfig({...tileConfig, colorDescription: e.target.value})}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        />
                                        <p className="text-[10px] text-slate-500 mt-1 italic">Type "White" to auto-adjust mortar/oxide prices.</p>
                                    </div>

                                    {/* Tile Anchor Sheet Toggle */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-2`}>Anchor Sheet</label>
                                        <button
                                            onClick={() => { const u = !tileConfig.anchor.useAnchorSheet; setTileConfig(prev => ({ ...prev, useAnchorSheet: u, anchor: { ...prev.anchor, useAnchorSheet: u } })); }}
                                            className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-medium border w-full transition-colors ${
                                                tileConfig.anchor.useAnchorSheet
                                                    ? 'bg-blue-600 border-blue-600 text-white'
                                                    : `${cardBg} ${borderColor} ${textSecondary}`
                                            }`}
                                        >
                                            <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${tileConfig.anchor.useAnchorSheet ? 'border-white' : 'border-slate-500'}`}>
                                                {tileConfig.anchor.useAnchorSheet && <div className="w-2 h-2 bg-white rounded-sm"/>}
                                            </div>
                                            {tileConfig.anchor.useAnchorSheet ? 'Anchor Sheet: ON' : 'Anchor Sheet: OFF'}
                                        </button>
                                        <p className="text-[10px] text-slate-500 mt-1 italic">
                                            {tileConfig.anchor.useAnchorSheet ? `1 box tin tags + nails per ${tileConfig.anchor.sqPerBoxNails} sqs` : 'Toggle ON to include anchor sheet'}
                                        </p>
                                    </div>

                                    {/* Tile Anchor Sqft per roll */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Anchor Roll Coverage (sqft)</label>
                                        <input type="number" min="1" step="1"
                                            value={tileConfig.anchor.sqftPerRoll}
                                            onChange={(e) => setTileConfig(prev => ({ ...prev, anchor: { ...prev.anchor, sqftPerRoll: parseInt(e.target.value) || 1000 } }))}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        />
                                        <p className="text-[10px] text-slate-500 mt-1 italic">Sqft per roll of anchor sheet</p>
                                    </div>

                                    {/* Tile Anchor Sqs per box */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Sqs per Box (Nails/Tags)</label>
                                        <input type="number" min="1" step="1"
                                            value={tileConfig.anchor.sqPerBoxNails}
                                            onChange={(e) => setTileConfig(prev => ({ ...prev, anchor: { ...prev.anchor, sqPerBoxNails: parseInt(e.target.value) || 15 } }))}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        />
                                        <p className="text-[10px] text-slate-500 mt-1 italic">1 box nails + 1 box tin tags per X sqs</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* METAL ROOF CONFIGURATION INPUTS */}
                        {activeTab === 'metal-list' && !showPreview && (
                            <div className={`p-4 md:p-6 border-b ${borderColor} bg-slate-50/5`}>
                                <h4 className={`text-sm font-bold uppercase ${textSecondary} mb-4 flex items-center`}>
                                    <Settings size={14} className="mr-2"/> Metal Roof Selection
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-end">
                                    {/* Style Selection */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Panel Style</label>
                                        <select 
                                            value={metalConfig.style}
                                            onChange={(e) => setMetalConfig({...metalConfig, style: e.target.value as any})}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        >
                                            <option value="5V Crimp">5V Crimp</option>
                                            <option value="Snap Lock">Snap Lock</option>
                                            <option value="Standing Seam">Standing Seam</option>
                                            <option value="Mechanical Standing Seam">Mechanical Standing Seam</option>
                                        </select>
                                    </div>

                                    {/* Type/Finish Selection */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Material & Finish</label>
                                        <select 
                                            value={metalConfig.type}
                                            onChange={(e) => setMetalConfig({...metalConfig, type: e.target.value as any})}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        >
                                            <option value="24ga Galv Mill">24ga Galv Mill Finish (Base Price)</option>
                                            <option value="24ga Galv Pre-Finished">24ga Galv Pre-Finished (+10%)</option>
                                            <option value="24ga Galv Premium">24ga Galv Pre-Finished Premium (+20%)</option>
                                            <option value=".032 Aluminum">.032 Aluminum (+30%)</option>
                                            <option value=".040 Aluminum">.040 Aluminum (+40%)</option>
                                        </select>
                                    </div>

                                    {/* Color Description */}
                                    <div>
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Color Description</label>
                                        <input 
                                            type="text" 
                                            placeholder="e.g. Matte Black, Galvalume..."
                                            value={metalConfig.color}
                                            onChange={(e) => setMetalConfig({...metalConfig, color: e.target.value})}
                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                        />
                                    </div>

                                    {/* Versashield Toggle */}
                                    <div className="flex flex-col">
                                        <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Options</label>
                                        <button 
                                            onClick={() => setMetalConfig({...metalConfig, includeVersashield: !metalConfig.includeVersashield})}
                                            className={`flex items-center justify-center px-4 py-2 rounded border text-sm font-medium transition-colors ${metalConfig.includeVersashield ? 'bg-emerald-600 border-emerald-500 text-white' : `bg-transparent border-slate-600 ${textSecondary} hover:bg-slate-700`}`}
                                        >
                                            {metalConfig.includeVersashield ? <ToggleRight className="mr-2" /> : <ToggleLeft className="mr-2" />}
                                            Include Versashield
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* FLAT ROOF CONFIGURATION INPUTS */}
                        {activeTab === 'flat-list' && !showPreview && (
                            <div className={`p-4 md:p-6 border-b ${borderColor} bg-slate-50/5`}>
                                <h4 className={`text-sm font-bold uppercase ${textSecondary} mb-4 flex items-center`}>
                                    <Settings size={14} className="mr-2"/> System Configuration
                                </h4>
                                <div className="grid grid-cols-1 gap-6">
                                    {/* General Info */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-200/50">
                                        <div>
                                            <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Existing Deck</label>
                                            <select 
                                                value={flatConfig.deckType}
                                                onChange={(e) => setFlatConfig({...flatConfig, deckType: e.target.value as any})}
                                                className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                            >
                                                <option value="Concrete">Concrete</option>
                                                <option value="Metal">Metal</option>
                                                <option value="Wood">Wood</option>
                                                <option value="Tectum">Tectum</option>
                                                <option value="LWIC over Metal">LWIC over Metal</option>
                                                <option value="LWIC over Concrete">LWIC over Concrete</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className={`block text-xs font-medium ${textSecondary} mb-1`}>Existing Thickness (in)</label>
                                            <input 
                                                type="text"
                                                value={flatConfig.existingThickness}
                                                onChange={(e) => setFlatConfig({...flatConfig, existingThickness: e.target.value})}
                                                className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className={`block text-xs font-medium ${textSecondary} mb-1`}># Insulation Layers</label>
                                            <input 
                                                type="number"
                                                min="0"
                                                max="10"
                                                value={flatConfig.insulationLayers.length}
                                                onChange={(e) => updateLayerCount('insulationLayers', parseInt(e.target.value) || 0)}
                                                className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                            />
                                        </div>
                                        <div>
                                            <label className={`block text-xs font-medium ${textSecondary} mb-1`}># Roofing Layers</label>
                                            <input 
                                                type="number"
                                                min="0"
                                                max="10"
                                                value={flatConfig.roofingLayers.length}
                                                onChange={(e) => updateLayerCount('roofingLayers', parseInt(e.target.value) || 0)}
                                                className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                            />
                                        </div>
                                    </div>
                                    
                                    {/* Dynamic Insulation Layers */}
                                    {flatConfig.insulationLayers.length > 0 && (
                                        <div className="space-y-2">
                                            <label className={`text-xs font-bold uppercase ${textSecondary}`}>Insulation Details</label>
                                            {flatConfig.insulationLayers.map((layer, idx) => (
                                                <div key={layer.id} className="p-3 border border-slate-700/50 rounded-lg bg-slate-800/20 mb-2">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-2">
                                                        <div className="flex-1">
                                                            <label className={`text-[10px] uppercase font-bold mb-1 block ${textSecondary}`}>Layer Type</label>
                                                            <select 
                                                                value={layer.type}
                                                                onChange={(e) => updateLayerDetail('insulationLayers', idx, 'type', e.target.value)}
                                                                className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                                            >
                                                                <option value="">Select Insulation Type...</option>
                                                                <option value="Polyiso Foam">Polyiso Foam</option>
                                                                <option value="Perlite Insulation">Perlite Insulation</option>
                                                                <option value="Structodeck">Structodeck</option>
                                                                <option value="EPS">EPS</option>
                                                                <option value="Wood Fiber">Wood Fiber</option>
                                                            </select>
                                                        </div>
                                                        <div className="flex-1">
                                                            <label className={`text-[10px] uppercase font-bold mb-1 block ${textSecondary}`}>Attachment</label>
                                                            <select
                                                                value={layer.attachment}
                                                                onChange={(e) => updateLayerDetail('insulationLayers', idx, 'attachment', e.target.value)}
                                                                className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                                            >
                                                                <option value="">Select Attachment...</option>
                                                                {INSULATION_ATTACHMENT_OPTIONS.map(opt => (
                                                                    <option key={opt} value={opt}>{opt}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <label className={`text-[10px] uppercase font-bold mb-1 block ${textSecondary}`}>Description / Product</label>
                                                        <input 
                                                            type="text" 
                                                            placeholder="e.g. 2.0 Inch Flat"
                                                            value={layer.description}
                                                            onChange={(e) => updateLayerDetail('insulationLayers', idx, 'description', e.target.value)}
                                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Dynamic Roofing Layers */}
                                    {flatConfig.roofingLayers.length > 0 && (
                                        <div className="space-y-2">
                                            <label className={`text-xs font-bold uppercase ${textSecondary}`}>Roofing Layers Details</label>
                                            {flatConfig.roofingLayers.map((layer, idx) => (
                                                <div key={layer.id} className="p-3 border border-slate-700/50 rounded-lg bg-slate-800/20 mb-2">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-2">
                                                        <div className="flex-1">
                                                            <label className={`text-[10px] uppercase font-bold mb-1 block ${textSecondary}`}>Layer Type</label>
                                                            <select 
                                                                value={layer.type}
                                                                onChange={(e) => updateLayerDetail('roofingLayers', idx, 'type', e.target.value)}
                                                                className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                                            >
                                                                <option value="">Select Layer Type...</option>
                                                                <option value="Cap Sheet">Cap Sheet</option>
                                                                <option value="Interply">Interply</option>
                                                                <option value="Base Sheet">Base Sheet</option>
                                                                <option value="Vapor Barrier">Vapor Barrier</option>
                                                                <option value="Fire Barrier">Fire Barrier</option>
                                                            </select>
                                                        </div>
                                                        <div className="flex-1">
                                                            <label className={`text-[10px] uppercase font-bold mb-1 block ${textSecondary}`}>Attachment</label>
                                                            <select
                                                                value={layer.attachment}
                                                                onChange={(e) => updateLayerDetail('roofingLayers', idx, 'attachment', e.target.value)}
                                                                className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                                            >
                                                                <option value="">Select Attachment...</option>
                                                                {ROOFING_ATTACHMENT_OPTIONS.map(opt => (
                                                                    <option key={opt} value={opt}>{opt}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <label className={`text-[10px] uppercase font-bold mb-1 block ${textSecondary}`}>Description / Product</label>
                                                        <input 
                                                            type="text" 
                                                            placeholder="e.g. G410 Smooth"
                                                            value={layer.description}
                                                            onChange={(e) => updateLayerDetail('roofingLayers', idx, 'description', e.target.value)}
                                                            className={`w-full text-sm border rounded px-3 py-2 ${cardBg} ${textPrimary} outline-none focus:ring-1 focus:ring-blue-500`}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className={`text-left text-xs ${textSecondary} bg-slate-50/5 border-b ${borderColor}`}>
                                        <th className="px-6 py-3 font-semibold uppercase tracking-wider w-1/3">Item</th>
                                        <th className="px-6 py-3 font-semibold uppercase tracking-wider text-center">Qty</th>
                                        <th className="px-6 py-3 font-semibold uppercase tracking-wider text-center">Unit</th>
                                        <th className="px-6 py-3 font-semibold uppercase tracking-wider text-right w-24">Unit Price</th>
                                        <th className="px-6 py-3 font-semibold uppercase tracking-wider text-right w-24">Total Cost</th>
                                        {!showPreview && <th className="px-4 py-3 text-right w-10"></th>}
                                    </tr>
                                </thead>
                                <tbody className={`divide-y ${borderColor}`}>
                                    {getActiveList()
                                    .filter(item => !showPreview || item.quantity > 0)
                                    .map((item) => (
                                        <tr key={item.id} className={`group ${isLightMode ? 'hover:bg-slate-50' : 'hover:bg-slate-700/30'} break-inside-avoid`}>
                                            <td className="px-6 py-3 align-middle">
                                                <div className="flex flex-col">
                                                    {item.category === 'Custom' && !showPreview ? (
                                                        <input 
                                                            type="text" 
                                                            value={item.name}
                                                            onChange={(e) => handleNameChange(item.id, e.target.value)}
                                                            className={`w-full bg-transparent border-b border-transparent hover:border-slate-500 focus:border-blue-500 focus:outline-none ${textPrimary} font-medium`}
                                                        />
                                                    ) : (
                                                        <span className={`${textPrimary} font-medium`}>{item.name}</span>
                                                    )}
                                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                                        {item.category}
                                                        {item.notes && <span className="ml-1 text-slate-400">({item.notes})</span>}
                                                    </div>
                                                    
                                                    {/* User Description Field */}
                                                    {(item.requiresDescription || item.userDescription) && (
                                                        <div className="mt-2">
                                                            {!showPreview ? (
                                                                <input 
                                                                    type="text" 
                                                                    placeholder="Product / Brand Name"
                                                                    value={item.userDescription || ''}
                                                                    onChange={(e) => handleUserDescriptionChange(item.id, e.target.value)}
                                                                    className={`w-full text-xs bg-transparent border rounded px-2 py-1 ${borderColor} ${textSecondary} focus:border-blue-500 outline-none`}
                                                                />
                                                            ) : (
                                                                item.userDescription && <div className={`text-xs ${textAccent} font-medium mt-1 italic`}>{item.userDescription}</div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Anchor Sheet Toggle -- inline on the row */}
                                                    {(item as any).isAnchorSheetItem && !showPreview && (
                                                        <button
                                                            onClick={() => {
                                                                if (activeTab === 'shingle-list') {
                                                                    setShingleConfig(prev => ({ anchor: { ...prev.anchor, useAnchorSheet: !prev.anchor.useAnchorSheet } }));
                                                                } else {
                                                                    const u = !tileConfig.anchor.useAnchorSheet;
                                                                    setTileConfig(prev => ({ ...prev, useAnchorSheet: u, anchor: { ...prev.anchor, useAnchorSheet: u } }));
                                                                }
                                                            }}
                                                            className={`mt-2 flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border transition-colors ${
                                                                (activeTab === 'shingle-list' ? shingleConfig.anchor.useAnchorSheet : tileConfig.anchor.useAnchorSheet)
                                                                    ? 'bg-emerald-600 border-emerald-500 text-white'
                                                                    : `${isLightMode ? 'bg-slate-100 border-slate-300 text-slate-500' : 'bg-slate-700 border-slate-600 text-slate-400'}`
                                                            }`}
                                                        >
                                                            <div className={`w-3.5 h-3.5 rounded-sm border-2 flex items-center justify-center flex-shrink-0 ${(activeTab === 'shingle-list' ? shingleConfig.anchor.useAnchorSheet : tileConfig.anchor.useAnchorSheet) ? 'border-white' : 'border-slate-500'}`}>
                                                                {(activeTab === 'shingle-list' ? shingleConfig.anchor.useAnchorSheet : tileConfig.anchor.useAnchorSheet) && <span className="text-white text-[8px] leading-none font-bold">+</span>}
                                                            </div>
                                                            {(activeTab === 'shingle-list' ? shingleConfig.anchor.useAnchorSheet : tileConfig.anchor.useAnchorSheet) ? 'Anchor Sheet: ON' : 'Anchor Sheet: OFF'}
                                                        </button>
                                                    )}
                                                    {(item as any).isAnchorSheetItem && showPreview && (activeTab === 'shingle-list' ? shingleConfig.anchor.useAnchorSheet : tileConfig.anchor.useAnchorSheet) && (
                                                        <span className="text-[10px] text-emerald-400 font-medium mt-0.5">  Anchor Sheet Included</span>
                                                    )}

                                                    {/* Variant Dropdown */}
                                                    {item.variants && item.variants.length > 0 && !showPreview &&
                                                        (!(item as any).isAnchorSheetItem || (activeTab === 'shingle-list' ? shingleConfig.anchor.useAnchorSheet : tileConfig.anchor.useAnchorSheet)) && (
                                                        <select
                                                            value={item.selectedVariant || ''}
                                                            onChange={(e) => {
                                                                const chosen = item.variants!.find(v => v.label === e.target.value);
                                                                if (!chosen) return;
                                                                const list = getActiveList().map(m =>
                                                                    m.id === item.id
                                                                        ? { ...m, selectedVariant: chosen.label, unitPrice: chosen.unitPrice }
                                                                        : m
                                                                );
                                                                setActiveList(list);
                                                            }}
                                                            className={`mt-1.5 w-full text-xs border rounded px-2 py-1 ${cardBg} ${textSecondary} outline-none focus:ring-1 focus:ring-blue-500 ${borderColor}`}
                                                        >
                                                            {item.variants.map(v => (
                                                                <option key={v.label} value={v.label}>{v.label}</option>
                                                            ))}
                                                        </select>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-3 align-middle text-center align-top pt-5">
                                                {!showPreview ? (
                                                    <input 
                                                        type="number" 
                                                        min="0"
                                                        value={item.quantity} 
                                                        onChange={(e) => handleQuantityChange(item.id, parseInt(e.target.value) || 0)}
                                                        className={`w-16 text-center bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-blue-500 outline-none ${borderColor} ${textPrimary}`}
                                                    />
                                                ) : (
                                                    <span className={`${textPrimary} font-bold`}>{item.quantity}</span>
                                                )}
                                            </td>
                                            <td className={`px-6 py-3 align-middle text-center align-top pt-5`}>
                                                {!showPreview ? (
                                                    <input 
                                                        type="text" 
                                                        value={item.unit}
                                                        onChange={(e) => handleUnitChange(item.id, e.target.value)}
                                                        className={`w-20 text-center bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-blue-500 outline-none ${borderColor} ${textPrimary} text-sm`}
                                                    />
                                                ) : (
                                                    <span className={`${textSecondary}`}>{item.unit}</span>
                                                )}
                                            </td>
                                            
                                            {/* Unit Price Column */}
                                            <td className="px-6 py-3 align-middle text-right align-top pt-5">
                                                {!showPreview ? (
                                                    <input 
                                                        type="number" 
                                                        min="0"
                                                        step="0.01"
                                                        value={item.unitPrice || 0}
                                                        onChange={(e) => handleUnitPriceChange(item.id, parseFloat(e.target.value) || 0)}
                                                        className={`w-24 text-right bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-blue-500 outline-none ${borderColor} ${textPrimary}`}
                                                    />
                                                ) : (
                                                    <span className={`${textPrimary} font-mono`}>{formatCurrency(item.unitPrice || 0)}</span>
                                                )}
                                            </td>
                                            
                                            {/* Total Cost Column (Calculated with 7% Tax for Materials) */}
                                            <td className="px-6 py-3 align-middle text-right align-top pt-6">
                                                <span className={`${textPrimary} font-mono font-bold`}>
                                                    {formatCurrency((item.quantity * (item.unitPrice || 0)) * 1.07)}
                                                </span>
                                                <div className="text-[9px] text-slate-500 mt-0.5">incl. tax</div>
                                            </td>

                                            {!showPreview && (
                                                <td className="px-4 py-3 align-middle text-right align-top pt-6">
                                                    <button 
                                                        onClick={() => handleDeleteItem(item.id)}
                                                        className="text-slate-500 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                        title="Remove Item"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                                
                                {/* Material Subtotal Row */}
                                <tfoot className={`${footerBg} border-t-2 ${borderColor} break-inside-avoid`}>
                                    <tr>
                                        <td colSpan={3} className="px-6 py-4"></td>
                                        <td className={`px-6 py-2 text-right text-xs uppercase font-bold ${textSecondary}`}>Material Subtotal</td>
                                        <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(materialSubtotal)}</td>
                                        {!showPreview && <td></td>}
                                    </tr>
                                    <tr>
                                        <td colSpan={3} className="px-6 py-0"></td>
                                        <td className={`px-6 py-2 text-right text-xs uppercase font-bold ${textSecondary}`}>Tax (7%)</td>
                                        <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(materialTax)}</td>
                                        {!showPreview && <td></td>}
                                    </tr>
                                    {/* Cost Pre-Markup */}
                                    <tr>
                                        <td colSpan={3} className="px-6 py-0"></td>
                                        <td className={`px-6 py-2 text-right text-xs uppercase font-bold ${textSecondary}`}>Total Cost (Pre-Markup)</td>
                                        <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(materialCost)}</td>
                                        {!showPreview && <td></td>}
                                    </tr>
                                    {/* Markup Input */}
                                    <tr>
                                        <td colSpan={3} className="px-6 py-0"></td>
                                        <td className={`px-6 py-2 text-right text-xs uppercase font-bold ${textSecondary} flex items-center justify-end`}>
                                            Markup 
                                            {!showPreview && (
                                                <div className={`flex items-center ml-2 rounded border w-20 overflow-hidden ${isLightMode ? 'bg-white border-slate-300' : 'bg-slate-700 border-slate-600'}`}>
                                                    <input 
                                                        type="number" 
                                                        min="0"
                                                        value={materialMarkup}
                                                        onChange={(e) => setMaterialMarkup(parseFloat(e.target.value) || 0)}
                                                        className={`w-full px-1 py-0.5 text-right outline-none text-xs ${isLightMode ? 'text-black' : 'bg-transparent text-white'}`}
                                                    />
                                                    <span className={`px-1 text-xs border-l ${isLightMode ? 'bg-slate-100 text-slate-500 border-slate-300' : 'bg-slate-600 text-slate-300 border-slate-500'}`}>%</span>
                                                </div>
                                            )}
                                            {showPreview && <span className="ml-1">({materialMarkup}%)</span>}
                                        </td>
                                        <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(materialMarkupAmount)}</td>
                                        {!showPreview && <td></td>}
                                    </tr>
                                    <tr className="border-t border-slate-700/20">
                                        <td colSpan={3} className="px-6 py-2"></td>
                                        <td className={`px-6 py-2 text-right text-sm uppercase font-bold ${textPrimary}`}>Final Material Total</td>
                                        <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(materialFinalTotal)}</td>
                                        {!showPreview && <td></td>}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* Add Custom Item Row (Material) */}
                        {!showPreview && (
                            <div className={`p-4 border-t ${borderColor} bg-slate-50/5`}>
                                {!isAddingItem ? (
                                    <button 
                                        onClick={() => setIsAddingItem(true)}
                                        className="flex items-center text-sm text-blue-500 hover:text-blue-400 font-medium px-2 py-1 rounded hover:bg-blue-500/10 transition-colors"
                                    >
                                        <Plus size={16} className="mr-2" /> Add Material Item
                                    </button>
                                ) : (
                                    <div className="flex flex-col md:flex-row gap-3 animate-in fade-in slide-in-from-top-1">
                                        <input 
                                            type="text" 
                                            placeholder="Item Name (e.g., Solar Mounts)"
                                            value={newMaterial.name}
                                            onChange={(e) => setNewMaterial({...newMaterial, name: e.target.value})}
                                            className={`flex-1 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-blue-500 outline-none`}
                                            autoFocus
                                        />
                                        <div className="flex gap-3">
                                            <input 
                                                type="number" 
                                                placeholder="Qty"
                                                min="1"
                                                value={newMaterial.quantity}
                                                onChange={(e) => setNewMaterial({...newMaterial, quantity: parseInt(e.target.value)})}
                                                className={`w-20 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-blue-500 outline-none`}
                                            />
                                            <input 
                                                type="text" 
                                                placeholder="Unit"
                                                value={newMaterial.unit}
                                                onChange={(e) => setNewMaterial({...newMaterial, unit: e.target.value})}
                                                className={`w-24 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-blue-500 outline-none`}
                                            />
                                            <input 
                                                type="number" 
                                                placeholder="Price"
                                                min="0"
                                                step="0.01"
                                                value={newMaterial.unitPrice}
                                                onChange={(e) => setNewMaterial({...newMaterial, unitPrice: parseFloat(e.target.value) || 0})}
                                                className={`w-24 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-blue-500 outline-none`}
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button 
                                                onClick={handleAddItem}
                                                disabled={!newMaterial.name}
                                                className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                Add
                                            </button>
                                            <button 
                                                onClick={() => setIsAddingItem(false)}
                                                className={`px-3 py-2 rounded text-sm ${textSecondary} hover:${textPrimary}`}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    
                    {/* --- INCIDENTALS SECTION (Flat & Shingle & Tile) --- */}
                    <div className={`border ${cardBg} rounded-xl overflow-hidden mt-8 break-inside-avoid`}>
                             <div className={`px-6 py-4 border-b ${borderColor} bg-slate-50/5`}>
                                <h3 className={`font-semibold ${textPrimary} flex items-center`}>
                                    <HardHat size={18} className="mr-2 text-amber-500" />
                                    Job Incidentals & Labor
                                </h3>
                            </div>
                            
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className={`text-left text-xs ${textSecondary} bg-slate-50/5 border-b ${borderColor}`}>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider w-1/3">Item</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-center">Qty / Days</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-center">Unit</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-right w-24">Unit Cost</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-right w-24">Total</th>
                                            {!showPreview && <th className="px-4 py-3 text-right w-10"></th>}
                                        </tr>
                                    </thead>
                                    <tbody className={`divide-y ${borderColor}`}>
                                        {getActiveIncidentals()
                                            .filter(item => !showPreview || item.quantity > 0)
                                            .map((item) => (
                                            <tr key={item.id} className={`group ${isLightMode ? 'hover:bg-slate-50' : 'hover:bg-slate-700/30'}`}>
                                                <td className="px-6 py-3 align-middle font-medium">
                                                    <span className={textPrimary}>{item.name}</span>
                                                    {item.notes && <div className="text-[10px] text-slate-500 mt-0.5">{item.notes}</div>}
                                                </td>
                                                <td className="px-6 py-3 align-middle text-center">
                                                    {!showPreview ? (
                                                        <input 
                                                            type="number" 
                                                            min="0"
                                                            value={item.quantity} 
                                                            onChange={(e) => handleIncidentalChange(item.id, 'quantity', parseInt(e.target.value) || 0)}
                                                            className={`w-16 text-center bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-amber-500 outline-none ${borderColor} ${textPrimary}`}
                                                        />
                                                    ) : (
                                                        <span className={`${textPrimary} font-bold`}>{item.quantity}</span>
                                                    )}
                                                </td>
                                                 <td className="px-6 py-3 align-middle text-center">
                                                    {!showPreview ? (
                                                        <input 
                                                            type="text" 
                                                            value={item.unit}
                                                            onChange={(e) => handleIncidentalChange(item.id, 'unit', e.target.value)}
                                                            className={`w-20 text-center bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-amber-500 outline-none ${borderColor} ${textSecondary} text-xs`}
                                                        />
                                                    ) : (
                                                        <span className={`${textSecondary} text-xs`}>{item.unit}</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 align-middle text-right">
                                                    {!showPreview ? (
                                                        <input 
                                                            type="number" 
                                                            min="0"
                                                            step="0.01"
                                                            value={item.unitPrice || 0}
                                                            onChange={(e) => handleIncidentalChange(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                                            className={`w-24 text-right bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-amber-500 outline-none ${borderColor} ${textPrimary}`}
                                                        />
                                                    ) : (
                                                        <span className={`${textPrimary} font-mono`}>{formatCurrency(item.unitPrice || 0)}</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 align-middle text-right">
                                                    <span className={`${textPrimary} font-mono font-bold`}>
                                                        {formatCurrency((item.quantity * (item.unitPrice || 0)))}
                                                    </span>
                                                </td>
                                                {!showPreview && (
                                                    <td className="px-4 py-3 align-middle text-right">
                                                        <button 
                                                            onClick={() => handleDeleteIncidental(item.id)}
                                                            className="text-slate-500 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                            title="Remove Incidental"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot className={`${footerBg} border-t-2 ${borderColor}`}>
                                         <tr>
                                            <td colSpan={3} className="px-6 py-4"></td>
                                            <td className={`px-6 py-2 text-right text-xs uppercase font-bold ${textSecondary}`}>Incidental Subtotal</td>
                                            <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(incidentalSubtotal)}</td>
                                            {!showPreview && <td></td>}
                                        </tr>
                                        {/* Incidental Markup */}
                                        <tr>
                                            <td colSpan={3} className="px-6 py-0"></td>
                                            <td className={`px-6 py-2 text-right text-xs uppercase font-bold ${textSecondary} flex items-center justify-end`}>
                                                Markup 
                                                {!showPreview && (
                                                    <div className={`flex items-center ml-2 rounded border w-20 overflow-hidden ${isLightMode ? 'bg-white border-slate-300' : 'bg-slate-700 border-slate-600'}`}>
                                                        <input 
                                                            type="number" 
                                                            min="0"
                                                            value={incidentalMarkup}
                                                            onChange={(e) => setIncidentalMarkup(parseFloat(e.target.value) || 0)}
                                                            className={`w-full px-1 py-0.5 text-right outline-none text-xs ${isLightMode ? 'text-black' : 'bg-transparent text-white'}`}
                                                        />
                                                        <span className={`px-1 text-xs border-l ${isLightMode ? 'bg-slate-100 text-slate-500 border-slate-300' : 'bg-slate-600 text-slate-300 border-slate-500'}`}>%</span>
                                                    </div>
                                                )}
                                                {showPreview && <span className="ml-1">({incidentalMarkup}%)</span>}
                                            </td>
                                            <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(incidentalMarkupAmount)}</td>
                                            {!showPreview && <td></td>}
                                        </tr>
                                        <tr className="border-t border-slate-700/20">
                                            <td colSpan={3} className="px-6 py-2"></td>
                                            <td className={`px-6 py-2 text-right text-sm uppercase font-bold ${textPrimary}`}>Final Incidental Total</td>
                                            <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(incidentalFinalTotal)}</td>
                                            {!showPreview && <td></td>}
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                            
                            {/* Add Custom Incidental */}
                            {!showPreview && (
                                <div className={`p-4 border-t ${borderColor} bg-slate-50/5`}>
                                    {!isAddingIncidental ? (
                                        <button 
                                            onClick={() => setIsAddingIncidental(true)}
                                            className="flex items-center text-sm text-amber-500 hover:text-amber-400 font-medium px-2 py-1 rounded hover:bg-amber-500/10 transition-colors"
                                        >
                                            <Plus size={16} className="mr-2" /> Add Custom Incidental
                                        </button>
                                    ) : (
                                        <div className="flex flex-col md:flex-row gap-3 animate-in fade-in slide-in-from-top-1">
                                            <input 
                                                type="text" 
                                                placeholder="Custom Incidental Name"
                                                value={newIncidental.name}
                                                onChange={(e) => setNewIncidental({...newIncidental, name: e.target.value})}
                                                className={`flex-1 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-amber-500 outline-none`}
                                                autoFocus
                                            />
                                            <div className="flex gap-3">
                                                 <input 
                                                    type="number" 
                                                    placeholder="Qty"
                                                    min="1"
                                                    value={newIncidental.quantity}
                                                    onChange={(e) => setNewIncidental({...newIncidental, quantity: parseInt(e.target.value)})}
                                                    className={`w-20 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-amber-500 outline-none`}
                                                />
                                                 <input 
                                                    type="text" 
                                                    placeholder="Unit"
                                                    value={newIncidental.unit}
                                                    onChange={(e) => setNewIncidental({...newIncidental, unit: e.target.value})}
                                                    className={`w-24 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-amber-500 outline-none`}
                                                />
                                                <input 
                                                    type="number" 
                                                    placeholder="Cost"
                                                    min="0"
                                                    step="0.01"
                                                    value={newIncidental.unitPrice}
                                                    onChange={(e) => setNewIncidental({...newIncidental, unitPrice: parseFloat(e.target.value) || 0})}
                                                    className={`w-24 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-amber-500 outline-none`}
                                                />
                                            </div>
                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={handleAddIncidental}
                                                    disabled={!newIncidental.name}
                                                    className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                                >
                                                    Add
                                                </button>
                                                <button 
                                                    onClick={() => setIsAddingIncidental(false)}
                                                    className={`px-3 py-2 rounded text-sm ${textSecondary} hover:${textPrimary}`}
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    
                    {/* --- SUBCONTRACTOR LABOR SECTION (Flat & Shingle & Tile & Metal) --- */}
                    <div className={`border ${cardBg} rounded-xl overflow-hidden mt-8 break-inside-avoid`}>
                             <div className={`px-6 py-4 border-b ${borderColor} bg-slate-50/5`}>
                                <h3 className={`font-semibold ${textPrimary} flex items-center`}>
                                    <Users size={18} className="mr-2 text-indigo-500" />
                                    Subcontractor Labor
                                </h3>
                            </div>
                            
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className={`text-left text-xs ${textSecondary} bg-slate-50/5 border-b ${borderColor}`}>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider w-1/3">Subcontractor / Scope</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-center">Qty</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-center">Unit</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-right w-24">Sub Cost</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-right w-20">Markup %</th>
                                            <th className="px-6 py-3 font-semibold uppercase tracking-wider text-right w-24">Total</th>
                                            {!showPreview && <th className="px-4 py-3 text-right w-10"></th>}
                                        </tr>
                                    </thead>
                                    <tbody className={`divide-y ${borderColor}`}>
                                        {getActiveSubcontractors()
                                            .filter(item => !showPreview || item.quantity > 0)
                                            .map((item) => {
                                                const totalPerUnit = (item.unitPrice || 0) * (1 + (item.markupPercentage || 0) / 100);
                                                return (
                                                <tr key={item.id} className={`group ${isLightMode ? 'hover:bg-slate-50' : 'hover:bg-slate-700/30'}`}>
                                                    <td className="px-6 py-3 align-middle font-medium">
                                                        {!showPreview ? (
                                                            <div className="flex flex-col gap-2">
                                                                <input 
                                                                    type="text" 
                                                                    placeholder="Subcontractor Name"
                                                                    value={item.subcontractorName || ''}
                                                                    onChange={(e) => handleSubcontractorChange(item.id, 'subcontractorName', e.target.value)}
                                                                    className={`w-full bg-transparent border-b border-slate-600 hover:border-indigo-500 focus:border-indigo-500 focus:outline-none ${textPrimary} font-bold text-xs uppercase`}
                                                                />
                                                                <input 
                                                                    type="text" 
                                                                    placeholder="Item/Service Name"
                                                                    value={item.name}
                                                                    onChange={(e) => handleSubcontractorChange(item.id, 'name', e.target.value)}
                                                                    className={`w-full bg-transparent border-b border-transparent hover:border-slate-500 focus:border-indigo-500 focus:outline-none ${textPrimary} font-medium`}
                                                                />
                                                                <input 
                                                                    type="text" 
                                                                    placeholder="Description"
                                                                    value={item.userDescription || ''}
                                                                    onChange={(e) => handleSubcontractorChange(item.id, 'userDescription', e.target.value)}
                                                                    className={`w-full text-xs bg-transparent border rounded px-2 py-1 ${borderColor} ${textSecondary} focus:border-indigo-500 outline-none`}
                                                                />
                                                            </div>
                                                        ) : (
                                                            <div className="flex flex-col">
                                                                {item.subcontractorName && <div className="text-[10px] font-bold uppercase text-indigo-500 mb-0.5">{item.subcontractorName}</div>}
                                                                <span className={textPrimary}>{item.name}</span>
                                                                {item.userDescription && <div className={`text-xs ${textSecondary} mt-0.5`}>{item.userDescription}</div>}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-3 align-middle text-center align-top pt-4">
                                                        {!showPreview ? (
                                                            <input 
                                                                type="number" 
                                                                min="0"
                                                                value={item.quantity} 
                                                                onChange={(e) => handleSubcontractorChange(item.id, 'quantity', parseInt(e.target.value) || 0)}
                                                                className={`w-16 text-center bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-indigo-500 outline-none ${borderColor} ${textPrimary}`}
                                                            />
                                                        ) : (
                                                            <span className={`${textPrimary} font-bold`}>{item.quantity}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-3 align-middle text-center align-top pt-4">
                                                        {!showPreview ? (
                                                            <input 
                                                                type="text" 
                                                                value={item.unit}
                                                                onChange={(e) => handleSubcontractorChange(item.id, 'unit', e.target.value)}
                                                                className={`w-20 text-center bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-indigo-500 outline-none ${borderColor} ${textSecondary} text-xs`}
                                                            />
                                                        ) : (
                                                            <span className={`${textSecondary} text-xs`}>{item.unit}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-3 align-middle text-right align-top pt-4">
                                                        {!showPreview ? (
                                                            <input 
                                                                type="number" 
                                                                min="0"
                                                                step="0.01"
                                                                value={item.unitPrice || 0}
                                                                onChange={(e) => handleSubcontractorChange(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                                                className={`w-24 text-right bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-indigo-500 outline-none ${borderColor} ${textPrimary}`}
                                                            />
                                                        ) : (
                                                            <span className={`${textSecondary} font-mono text-xs`}>{formatCurrency(item.unitPrice || 0)}</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-3 align-middle text-right align-top pt-4">
                                                        {!showPreview ? (
                                                            <div className="flex items-center justify-end">
                                                                <input 
                                                                    type="number" 
                                                                    min="0"
                                                                    step="1"
                                                                    value={item.markupPercentage || 0}
                                                                    onChange={(e) => handleSubcontractorChange(item.id, 'markupPercentage', parseFloat(e.target.value) || 0)}
                                                                    className={`w-16 text-right bg-transparent border rounded py-1 px-1 focus:ring-1 focus:ring-indigo-500 outline-none ${borderColor} ${textPrimary}`}
                                                                />
                                                                <span className="ml-1 text-xs text-slate-500">%</span>
                                                            </div>
                                                        ) : (
                                                            <span className={`${textSecondary} text-xs`}>{item.markupPercentage || 0}%</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-3 align-middle text-right align-top pt-4">
                                                        <span className={`${textPrimary} font-mono font-bold`}>
                                                            {formatCurrency(item.quantity * totalPerUnit)}
                                                        </span>
                                                        {!showPreview && <div className="text-[9px] text-slate-500 mt-0.5">incl. markup</div>}
                                                    </td>
                                                    {!showPreview && (
                                                        <td className="px-4 py-3 align-middle text-right align-top pt-4">
                                                            <button 
                                                                onClick={() => handleDeleteSubcontractor(item.id)}
                                                                className="text-slate-500 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                                title="Remove Subcontractor"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </td>
                                                    )}
                                                </tr>
                                                );
                                            })}
                                    </tbody>
                                    <tfoot className={`${footerBg} border-t-2 ${borderColor}`}>
                                         <tr>
                                            <td colSpan={4} className="px-6 py-4"></td>
                                            <td className={`px-6 py-2 text-right text-xs uppercase font-bold ${textSecondary}`}>Subcontractor Total</td>
                                            <td className={`px-6 py-2 text-right font-mono font-bold ${textPrimary}`}>{formatCurrency(subcontractorSubtotal)}</td>
                                            {!showPreview && <td></td>}
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                            
                            {/* Add Custom Subcontractor */}
                            {!showPreview && (
                                <div className={`p-4 border-t ${borderColor} bg-slate-50/5`}>
                                    {!isAddingSubcontractor ? (
                                        <button 
                                            onClick={() => setIsAddingSubcontractor(true)}
                                            className="flex items-center text-sm text-indigo-500 hover:text-indigo-400 font-medium px-2 py-1 rounded hover:bg-indigo-500/10 transition-colors"
                                        >
                                            <Plus size={16} className="mr-2" /> Add Subcontractor
                                        </button>
                                    ) : (
                                        <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-top-1 border border-indigo-500/30 rounded-lg p-3 bg-indigo-500/5">
                                            {/* Row 1: Names */}
                                            <div className="flex flex-col md:flex-row gap-3">
                                                <input 
                                                    type="text" 
                                                    placeholder="Subcontractor Name (e.g. ABC Plumbing)"
                                                    value={newSubcontractor.subcontractorName}
                                                    onChange={(e) => setNewSubcontractor({...newSubcontractor, subcontractorName: e.target.value})}
                                                    className={`flex-1 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-indigo-500 outline-none font-bold`}
                                                    autoFocus
                                                />
                                                <input 
                                                    type="text" 
                                                    placeholder="Item/Service Name (e.g. Pipe Installation)"
                                                    value={newSubcontractor.name}
                                                    onChange={(e) => setNewSubcontractor({...newSubcontractor, name: e.target.value})}
                                                    className={`flex-[2] bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-indigo-500 outline-none`}
                                                />
                                            </div>
                                            
                                            {/* Row 2: Description */}
                                            <div>
                                                 <input 
                                                    type="text" 
                                                    placeholder="Scope Description..."
                                                    value={newSubcontractor.userDescription}
                                                    onChange={(e) => setNewSubcontractor({...newSubcontractor, userDescription: e.target.value})}
                                                    className={`w-full bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-indigo-500 outline-none`}
                                                />
                                            </div>

                                            {/* Row 3: Metrics */}
                                            <div className="flex flex-col md:flex-row gap-3 items-center">
                                                 <div className="flex gap-3 flex-wrap">
                                                    <div className="flex flex-col">
                                                        <label className="text-[10px] text-slate-500 uppercase font-bold mb-1">Qty</label>
                                                        <input 
                                                            type="number" 
                                                            placeholder="Qty"
                                                            min="1"
                                                            value={newSubcontractor.quantity}
                                                            onChange={(e) => setNewSubcontractor({...newSubcontractor, quantity: parseInt(e.target.value)})}
                                                            className={`w-20 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-indigo-500 outline-none`}
                                                        />
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <label className="text-[10px] text-slate-500 uppercase font-bold mb-1">Unit</label>
                                                        <input 
                                                            type="text" 
                                                            placeholder="Unit"
                                                            value={newSubcontractor.unit}
                                                            onChange={(e) => setNewSubcontractor({...newSubcontractor, unit: e.target.value})}
                                                            className={`w-24 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-indigo-500 outline-none`}
                                                        />
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <label className="text-[10px] text-slate-500 uppercase font-bold mb-1">Sub Cost ($)</label>
                                                        <input 
                                                            type="number" 
                                                            placeholder="Cost"
                                                            min="0"
                                                            step="0.01"
                                                            value={newSubcontractor.unitPrice}
                                                            onChange={(e) => setNewSubcontractor({...newSubcontractor, unitPrice: parseFloat(e.target.value) || 0})}
                                                            className={`w-24 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-indigo-500 outline-none`}
                                                        />
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <label className="text-[10px] text-slate-500 uppercase font-bold mb-1">Markup (%)</label>
                                                        <input 
                                                            type="number" 
                                                            placeholder="%"
                                                            min="0"
                                                            step="1"
                                                            value={newSubcontractor.markupPercentage}
                                                            onChange={(e) => setNewSubcontractor({...newSubcontractor, markupPercentage: parseFloat(e.target.value) || 0})}
                                                            className={`w-20 bg-transparent border ${borderColor} rounded px-3 py-2 text-sm ${textPrimary} focus:border-indigo-500 outline-none`}
                                                        />
                                                    </div>
                                                 </div>
                                                <div className="flex gap-2 ml-auto mt-auto">
                                                    <button 
                                                        onClick={handleAddSubcontractor}
                                                        disabled={!newSubcontractor.name}
                                                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed h-10 self-end"
                                                    >
                                                        Add Item
                                                    </button>
                                                    <button 
                                                        onClick={() => setIsAddingSubcontractor(false)}
                                                        className={`px-3 py-2 rounded text-sm ${textSecondary} hover:${textPrimary} h-10 self-end`}
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                    {/* --- LABOR SCHEDULE ESTIMATOR --- */}
                    <div className={`mt-8 p-5 rounded-xl border ${cardBg} ${borderColor} break-inside-avoid relative overflow-hidden`}>
                             <div className="absolute top-0 right-0 p-4 opacity-5">
                                 <CalendarClock size={80} />
                             </div>
                             <div className="flex flex-col md:flex-row gap-6 relative z-10">
                                 <div className="flex-1">
                                     <h3 className={`font-semibold ${textPrimary} flex items-center mb-2`}>
                                        <CalendarClock size={18} className="mr-2 text-cyan-500" />
                                        Labor Schedule Estimation
                                     </h3>
                                     <p className={`text-xs ${textSecondary} mb-4`}>
                                         Estimated duration based on total labor budget (Incidentals + Subcontractors + Line Item Labor).
                                     </p>
                                     <div className="flex flex-col gap-1">
                                         <div className={`text-sm ${textSecondary} flex justify-between border-b border-dashed border-slate-700/30 pb-1 mb-1`}>
                                             <span>Total Labor Budget</span>
                                             <span className="font-mono">{formatCurrency(laborStats.totalLaborCost)}</span>
                                         </div>
                                         <div className="text-[10px] text-slate-500 italic">
                                            Includes Incidentals (Labor), Subs & Direct Labor items
                                         </div>
                                     </div>
                                 </div>
                                 
                                 <div className="flex gap-4">
                                     <div className={`p-4 rounded-lg border ${borderColor} bg-cyan-900/10 flex flex-col items-center justify-center min-w-[120px]`}>
                                         <span className={`text-2xl font-bold ${isLightMode ? 'text-cyan-700' : 'text-cyan-400'}`}>
                                             {laborStats.manDays.toFixed(1)}
                                         </span>
                                         <span className={`text-[10px] uppercase font-bold ${textSecondary} mt-1`}>Man Days</span>
                                         <span className="text-[9px] text-slate-500 mt-0.5">@ $300/day</span>
                                     </div>
                                     <div className={`p-4 rounded-lg border ${borderColor} bg-indigo-900/10 flex flex-col items-center justify-center min-w-[120px]`}>
                                         <span className={`text-2xl font-bold ${isLightMode ? 'text-indigo-700' : 'text-indigo-400'}`}>
                                             {laborStats.crewDays.toFixed(1)}
                                         </span>
                                         <span className={`text-[10px] uppercase font-bold ${textSecondary} mt-1`}>Crew Days</span>
                                         <span className="text-[9px] text-slate-500 mt-0.5">10-Man Crew</span>
                                     </div>
                                 </div>
                             </div>
                        </div>
                    
                    {/* --- FINAL GRAND TOTAL FOOTER --- */}
                    <div className={`mt-8 p-6 rounded-xl border ${borderColor} ${footerBg} flex justify-end items-center shadow-lg break-inside-avoid`}>
                        <div className="text-right">
                             <div className={`text-sm ${textSecondary} mb-1`}>Project Grand Total</div>
                             <div className={`text-3xl font-black ${textAccent} flex items-center justify-end`}>
                                 {formatCurrency(grandTotal)}
                             </div>
                             <div className="text-[10px] text-slate-500 mt-1">Includes Materials, Tax, Incidentals, Subcontractors & Markup</div>
                        </div>
                    </div>
                </div>
            </>
        )}
      </div>
      )}
    </div>
  );
};