import React, { useState, useCallback } from 'react';
import { X, ChevronDown, ChevronRight, RotateCcw, Save, CheckCircle, Search, AlertTriangle, Plus, Trash2, PlusCircle } from 'lucide-react';
import { RoofPricingConfig, MaterialPriceConfig, VariantPrice, DEFAULT_PRICING, savePricing, AnchorFormulaDefaults, DEFAULT_ANCHOR_FORMULAS, loadAnchorFormulas, saveAnchorFormulas, ProposalDefaults, DEFAULT_PROPOSAL, loadProposalDefaults, saveProposalDefaults, PaymentMilestone } from '../pricingConfig';

interface Props {
  pricing: RoofPricingConfig[];
  onSave: (updated: RoofPricingConfig[]) => void;
  onClose: () => void;
}

const TAB_STYLES: Record<string, { active: string; pill: string; dot: string; variantBg: string; variantBorder: string; addBg: string }> = {
  Shingle: { active:'border-amber-400 text-amber-300', pill:'bg-amber-400/20 text-amber-300', dot:'bg-amber-400', variantBg:'bg-amber-950/30', variantBorder:'border-amber-800/40', addBg:'bg-amber-600 hover:bg-amber-500' },
  Tile:    { active:'border-rose-400 text-rose-300',   pill:'bg-rose-400/20 text-rose-300',   dot:'bg-rose-400',  variantBg:'bg-rose-950/30',   variantBorder:'border-rose-800/40',   addBg:'bg-rose-600 hover:bg-rose-500'   },
  Metal:   { active:'border-sky-400 text-sky-300',     pill:'bg-sky-400/20 text-sky-300',     dot:'bg-sky-400',   variantBg:'bg-sky-950/30',    variantBorder:'border-sky-800/40',    addBg:'bg-sky-600 hover:bg-sky-500'     },
  Flat:    { active:'border-violet-400 text-violet-300',pill:'bg-violet-400/20 text-violet-300',dot:'bg-violet-400',variantBg:'bg-violet-950/30',variantBorder:'border-violet-800/40', addBg:'bg-violet-600 hover:bg-violet-500'},
};

const fmt = (n: number) => n.toFixed(2);

const UNITS = ['Bundles', 'Rolls', 'Pieces', 'Boxes', 'Sheets', 'Bags', 'Pails', 'Units', 'Each', 'Linear Ft', 'Sq Ft', 'Squares', 'Tubes', 'Sets'];

interface NewItemForm {
  name: string;
  unit: string;
  basePrice: string;
  variants: { label: string; price: string }[];
}

const BLANK_FORM: NewItemForm = { name: '', unit: 'Each', basePrice: '0.00', variants: [] };

const PricingAdmin: React.FC<Props> = ({ pricing, onSave, onClose }) => {
  const [local, setLocal]         = useState<RoofPricingConfig[]>(() => JSON.parse(JSON.stringify(pricing)));
  const [activeTab, setTab]       = useState<string>('Shingle');
  const [search, setSearch]       = useState('');
  const [expanded, setExpanded]   = useState<Set<string>>(new Set());
  const [dirty, setDirty]         = useState(false);
  const [saved, setSaved]         = useState(false);
  const [showAddForm, setShowAddForm]   = useState(false);
  const [anchorFormulas, setAnchorFormulas] = useState<AnchorFormulaDefaults>(() => loadAnchorFormulas());
  const [showFormulaPanel, setShowFormulaPanel] = useState(false);
  const [proposalDefaults, setProposalDefaults] = useState<ProposalDefaults>(() => loadProposalDefaults());
  const [showProposalPanel, setShowProposalPanel] = useState(false);
  const [addingVariantTo, setAddingVariantTo] = useState<string | null>(null); // item key
  const [newVariant, setNewVariant]       = useState({ label: '', price: '0.00' });
  const [newItem, setNewItem]     = useState<NewItemForm>({ ...BLANK_FORM });
  const [addError, setAddError]   = useState('');

  // -- helpers ---------------------------------------------------------------
  const toggle = (key: string) =>
    setExpanded(prev => { const s = new Set(prev); s.has(key) ? s.delete(key) : s.add(key); return s; });

  const markDirty = () => { setDirty(true); setSaved(false); };

  const updateBasePrice = useCallback((roofType: string, itemId: string, val: string) => {
    const n = parseFloat(val);
    if (isNaN(n) || n < 0) return;
    setLocal(prev => prev.map(sec => sec.roofType !== roofType ? sec : {
      ...sec, items: sec.items.map(it => it.id !== itemId ? it : { ...it, basePrice: n }),
    }));
    markDirty();
  }, []);

  const updateVariantPrice = useCallback((roofType: string, itemId: string, label: string, val: string) => {
    const n = parseFloat(val);
    if (isNaN(n) || n < 0) return;
    setLocal(prev => prev.map(sec => sec.roofType !== roofType ? sec : {
      ...sec, items: sec.items.map(it => it.id !== itemId ? it : {
        ...it, variants: it.variants?.map(v => v.label !== label ? v : { ...v, price: n }),
      }),
    }));
    markDirty();
  }, []);

  const deleteItem = (roofType: string, itemId: string) => {
    if (!window.confirm('Remove this item from the material list?')) return;
    setLocal(prev => prev.map(sec => sec.roofType !== roofType ? sec : {
      ...sec, items: sec.items.filter(it => it.id !== itemId),
    }));
    markDirty();
  };

  const addVariantToItem = (roofType: string, itemId: string) => {
    if (!newVariant.label.trim()) return;
    const price = parseFloat(newVariant.price) || 0;
    const label = newVariant.label.trim();
    setLocal(prev => prev.map(sec => sec.roofType !== roofType ? sec : {
      ...sec, items: sec.items.map(it => {
        if (it.id !== itemId) return it;
        const existing = it.variants ?? [];
        if (existing.some(v => v.label === label)) return it; // no duplicates
        return {
          ...it,
          variants: [...existing, { label, price }],
          selectedVariant: it.selectedVariant ?? label,
        };
      }),
    }));
    setNewVariant({ label: '', price: '0.00' });
    setAddingVariantTo(null);
    markDirty();
  };

  const deleteVariant = (roofType: string, itemId: string, label: string) => {
    setLocal(prev => prev.map(sec => sec.roofType !== roofType ? sec : {
      ...sec, items: sec.items.map(it => {
        if (it.id !== itemId) return it;
        const remaining = (it.variants ?? []).filter(v => v.label !== label);
        return {
          ...it,
          variants: remaining.length > 0 ? remaining : undefined,
          selectedVariant: it.selectedVariant === label
            ? (remaining[0]?.label ?? undefined)
            : it.selectedVariant,
        };
      }),
    }));
    markDirty();
  };

  // -- add item --------------------------------------------------------------
  const addVariantRow = () =>
    setNewItem(f => ({ ...f, variants: [...f.variants, { label: '', price: '0.00' }] }));

  const removeVariantRow = (i: number) =>
    setNewItem(f => ({ ...f, variants: f.variants.filter((_, idx) => idx !== i) }));

  const updateVariantRow = (i: number, field: 'label' | 'price', val: string) =>
    setNewItem(f => ({ ...f, variants: f.variants.map((v, idx) => idx === i ? { ...v, [field]: val } : v) }));

  const commitNewItem = () => {
    setAddError('');
    if (!newItem.name.trim()) { setAddError('Item name is required.'); return; }
    const price = parseFloat(newItem.basePrice);
    if (isNaN(price) || price < 0) { setAddError('Enter a valid price.'); return; }
    for (const v of newItem.variants) {
      if (!v.label.trim()) { setAddError('All variant names must be filled in.'); return; }
    }

    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const variants: VariantPrice[] = newItem.variants.map(v => ({
      label: v.label.trim(),
      price: parseFloat(v.price) || 0,
    }));

    const item: MaterialPriceConfig = {
      id,
      name: newItem.name.trim(),
      unit: newItem.unit,
      basePrice: price,
      ...(variants.length > 0 && {
        variants,
        selectedVariant: variants[0].label,
      }),
    };

    setLocal(prev => prev.map(sec => sec.roofType !== activeTab ? sec : {
      ...sec, items: [...sec.items, item],
    }));
    markDirty();
    setNewItem({ ...BLANK_FORM });
    setShowAddForm(false);
  };

  const cancelAdd = () => { setNewItem({ ...BLANK_FORM }); setAddError(''); setShowAddForm(false); };

  // -- save / reset ----------------------------------------------------------
  const handleSave = () => {
    savePricing(local);
    saveAnchorFormulas(anchorFormulas);
    saveProposalDefaults(proposalDefaults);
    onSave(local);
    setDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleReset = () => {
    if (!window.confirm('Reset ALL prices back to factory defaults? Custom items and formula changes will be removed.')) return;
    const fresh: RoofPricingConfig[] = JSON.parse(JSON.stringify(DEFAULT_PRICING));
    const freshFormulas = { ...DEFAULT_ANCHOR_FORMULAS };
    const freshProposal = { ...DEFAULT_PROPOSAL, paymentMilestones: [...DEFAULT_PROPOSAL.paymentMilestones] };
    setLocal(fresh);
    setAnchorFormulas(freshFormulas);
    setProposalDefaults(freshProposal);
    savePricing(fresh);
    saveAnchorFormulas(freshFormulas);
    saveProposalDefaults(freshProposal);
    onSave(fresh);
    setDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  // -- filtered list ---------------------------------------------------------
  const section = local.find(s => s.roofType === activeTab);
  const items = (section?.items ?? []).filter(item => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return item.name.toLowerCase().includes(q) || item.variants?.some(v => v.label.toLowerCase().includes(q));
  });

  const totalPricePoints = local.reduce((a, s) =>
    a + s.items.reduce((b, i) => b + 1 + (i.variants?.length ?? 0), 0), 0);

  const style = TAB_STYLES[activeTab];

  // -- render ----------------------------------------------------------------
  return (
    <div className="fixed inset-0 z-[9998] flex flex-col bg-slate-950 text-slate-100 overflow-hidden">

      {/* -- TOP BAR -------------------------------------------------------- */}
      <div className="flex-none bg-slate-900 border-b border-slate-800">
        <div className="flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-xl font-bold text-white">Pricing Admin</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {totalPricePoints} price points . 4 roof types . Saved to this device
            </p>
          </div>
          <div className="flex items-center gap-3">
            {saved && (
              <span className="flex items-center gap-1.5 text-sm text-emerald-400 font-medium">
                <CheckCircle size={15} /> Saved
              </span>
            )}
            {dirty && !saved && (
              <span className="flex items-center gap-1.5 text-xs text-amber-400">
                <AlertTriangle size={13} /> Unsaved changes
              </span>
            )}
            <button onClick={() => { setShowFormulaPanel(p => !p); setShowProposalPanel(false); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-colors ${showFormulaPanel ? 'bg-slate-700 text-white border-slate-600' : 'text-slate-400 hover:text-white border-slate-700 hover:border-slate-500'}`}>
                Anchor Formulas
            </button>
            <button onClick={() => { setShowProposalPanel(p => !p); setShowFormulaPanel(false); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-colors ${showProposalPanel ? 'bg-slate-700 text-white border-slate-600' : 'text-slate-400 hover:text-white border-slate-700 hover:border-slate-500'}`}>
                Proposal Defaults
            </button>
            <button onClick={handleReset}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-rose-300 border border-slate-700 hover:border-rose-700 transition-colors">
              <RotateCcw size={13} /> Reset to Defaults
            </button>
            <button onClick={handleSave}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${dirty ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-slate-700 text-slate-400'}`}>
              <Save size={14} /> Save Prices
            </button>
            <button onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* TABS */}
        <div className="flex gap-1 px-6">
          {local.map(sec => {
            const s = TAB_STYLES[sec.roofType];
            const isActive = activeTab === sec.roofType;
            const variantCount = sec.items.reduce((a, i) => a + (i.variants?.length ?? 0), 0);
            return (
              <button key={sec.roofType} onClick={() => { setTab(sec.roofType); setSearch(''); setShowAddForm(false); }}
                className={`flex items-center gap-2 px-5 py-2.5 text-sm font-medium border-b-2 transition-all ${isActive ? `${s.active} bg-slate-800/50` : 'border-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800/30'}`}>
                <span className={`w-2 h-2 rounded-full flex-none ${s.dot}`} />
                {sec.roofType}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isActive ? s.pill : 'bg-slate-700/60 text-slate-500'}`}>
                  {sec.items.length}
                </span>
                {variantCount > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isActive ? s.pill : 'bg-slate-700/60 text-slate-500'}`}>
                    {variantCount} variants
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* -- SEARCH + ADD BUTTON --------------------------------------------- */}
      <div className="flex-none px-6 py-3 bg-slate-900/60 border-b border-slate-800/50 flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          <input type="text" placeholder={`Search ${activeTab} materials or variants...`}
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-4 py-2 text-sm bg-slate-800 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
              <X size={13} />
            </button>
          )}
        </div>
        {!showAddForm && (
          <button onClick={() => { setShowAddForm(true); setSearch(''); }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors ${style.addBg}`}>
            <Plus size={15} /> Add Item
          </button>
        )}
      </div>

      {/* -- ANCHOR FORMULA DEFAULTS PANEL --------------------------------- */}
      {showFormulaPanel && (
        <div className="flex-none border-b border-slate-700 bg-slate-800/40 px-6 py-4">
          <h3 className="text-sm font-bold text-white mb-1">Anchor Sheet Formula Defaults</h3>
          <p className="text-xs text-slate-500 mb-4">These defaults pre-fill the formula fields when a new report is opened. You can still override per-job in the report view.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Shingle */}
            <div className="bg-slate-800/60 rounded-xl border border-amber-800/30 p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-amber-400 flex-none"/>
                <span className="text-sm font-semibold text-amber-300">Shingle Roofs</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium tracking-wide">Sqft per Roll</label>
                  <input type="number" min="1" step="1"
                    value={anchorFormulas.shingle.sqftPerRoll}
                    onChange={e => { setAnchorFormulas(f => ({...f, shingle: {...f.shingle, sqftPerRoll: parseInt(e.target.value)||1000}})); markDirty(); }}
                    className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-amber-500 font-mono text-right" />
                  <p className="text-[10px] text-slate-500 mt-1">1 roll covers X sqft</p>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium tracking-wide">Sqs per Box (Nails/Tags)</label>
                  <input type="number" min="1" step="1"
                    value={anchorFormulas.shingle.sqPerBoxNails}
                    onChange={e => { setAnchorFormulas(f => ({...f, shingle: {...f.shingle, sqPerBoxNails: parseInt(e.target.value)||15}})); markDirty(); }}
                    className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-amber-500 font-mono text-right" />
                  <p className="text-[10px] text-slate-500 mt-1">1 box nails + 1 box tin tags per X sqs</p>
                </div>
              </div>
            </div>
            {/* Tile */}
            <div className="bg-slate-800/60 rounded-xl border border-rose-800/30 p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-rose-400 flex-none"/>
                <span className="text-sm font-semibold text-rose-300">Tile Roofs</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium tracking-wide">Sqft per Roll</label>
                  <input type="number" min="1" step="1"
                    value={anchorFormulas.tile.sqftPerRoll}
                    onChange={e => { setAnchorFormulas(f => ({...f, tile: {...f.tile, sqftPerRoll: parseInt(e.target.value)||1000}})); markDirty(); }}
                    className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-rose-500 font-mono text-right" />
                  <p className="text-[10px] text-slate-500 mt-1">1 roll covers X sqft</p>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium tracking-wide">Sqs per Box (Nails/Tags)</label>
                  <input type="number" min="1" step="1"
                    value={anchorFormulas.tile.sqPerBoxNails}
                    onChange={e => { setAnchorFormulas(f => ({...f, tile: {...f.tile, sqPerBoxNails: parseInt(e.target.value)||15}})); markDirty(); }}
                    className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-rose-500 font-mono text-right" />
                  <p className="text-[10px] text-slate-500 mt-1">1 box nails + 1 box tin tags per X sqs</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* -- PROPOSAL DEFAULTS PANEL ---------------------------------------- */}
      {showProposalPanel && (
        <div className="flex-none border-b border-slate-700 bg-slate-800/40 px-6 py-5 overflow-y-auto max-h-[60vh]">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-bold text-white">Proposal Defaults</h3>
            <span className="text-xs text-slate-500">Changes here pre-fill every new proposal -- you can still edit per-job</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">

            {/* -- Company Info -- */}
            <div className="bg-slate-800/60 rounded-xl border border-slate-700 p-4">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide mb-3">Company Info</h4>
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium">Company Name</label>
                  <input type="text" value={proposalDefaults.companyName}
                    onChange={e => { setProposalDefaults(p => ({...p, companyName: e.target.value})); markDirty(); }}
                    className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium">Address (use \n for line break)</label>
                  <input type="text" value={proposalDefaults.address}
                    onChange={e => { setProposalDefaults(p => ({...p, address: e.target.value})); markDirty(); }}
                    className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium">Phone</label>
                    <input type="text" value={proposalDefaults.phone}
                      onChange={e => { setProposalDefaults(p => ({...p, phone: e.target.value})); markDirty(); }}
                      className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium">Website</label>
                    <input type="text" value={proposalDefaults.website}
                      onChange={e => { setProposalDefaults(p => ({...p, website: e.target.value})); markDirty(); }}
                      className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 uppercase font-medium">License Number</label>
                  <input type="text" value={proposalDefaults.licenseNumber}
                    onChange={e => { setProposalDefaults(p => ({...p, licenseNumber: e.target.value})); markDirty(); }}
                    className="w-full px-3 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500" />
                </div>
              </div>
            </div>

            {/* -- Payment Milestones -- */}
            <div className="bg-slate-800/60 rounded-xl border border-slate-700 p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide">Payment Schedule</h4>
                <button
                  onClick={() => { setProposalDefaults(p => ({...p, paymentMilestones: [...p.paymentMilestones, { label: 'New Milestone', pct: 0 }]})); markDirty(); }}
                  className="flex items-center gap-1 px-2 py-1 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded text-xs border border-slate-600"
                >
                  <Plus size={11} /> Add Row
                </button>
              </div>
              <div className="space-y-2">
                {proposalDefaults.paymentMilestones.map((m, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="text" value={m.label}
                      onChange={e => { const ms = [...proposalDefaults.paymentMilestones]; ms[i] = {...ms[i], label: e.target.value}; setProposalDefaults(p => ({...p, paymentMilestones: ms})); markDirty(); }}
                      className="flex-1 px-2 py-1 text-xs bg-slate-700 border border-slate-600 rounded text-white focus:outline-none focus:border-blue-500"
                      placeholder="Milestone label" />
                    <input type="number" min="0" max="100" value={m.pct}
                      onChange={e => { const ms = [...proposalDefaults.paymentMilestones]; ms[i] = {...ms[i], pct: parseFloat(e.target.value)||0}; setProposalDefaults(p => ({...p, paymentMilestones: ms})); markDirty(); }}
                      className="w-14 px-2 py-1 text-xs bg-slate-700 border border-slate-600 rounded text-white text-right focus:outline-none focus:border-blue-500 font-mono" />
                    <span className="text-xs text-slate-400">%</span>
                    <button onClick={() => { const ms = proposalDefaults.paymentMilestones.filter((_, j) => j !== i); setProposalDefaults(p => ({...p, paymentMilestones: ms})); markDirty(); }}
                      className="p-1 text-slate-500 hover:text-red-400 transition-colors">
                      <X size={13} />
                    </button>
                  </div>
                ))}
                <div className={`text-right text-xs font-mono mt-1 ${Math.abs(proposalDefaults.paymentMilestones.reduce((a,m) => a+m.pct, 0) - 100) < 0.01 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  Total: {proposalDefaults.paymentMilestones.reduce((a,m) => a+m.pct, 0).toFixed(0)}%
                  {Math.abs(proposalDefaults.paymentMilestones.reduce((a,m) => a+m.pct, 0) - 100) > 0.01 && '   must equal 100%'}
                </div>
              </div>
            </div>

            {/* -- General Conditions -- */}
            <div className="bg-slate-800/60 rounded-xl border border-slate-700 p-4 lg:col-span-2">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide mb-3">General Conditions Text</h4>
              <textarea rows={6} value={proposalDefaults.generalConditions}
                onChange={e => { setProposalDefaults(p => ({...p, generalConditions: e.target.value})); markDirty(); }}
                className="w-full px-3 py-2 text-xs bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500 resize-y font-mono leading-relaxed"
                placeholder="General conditions paragraph..." />
              <p className="text-[10px] text-slate-500 mt-1">This appears verbatim in the printed proposal under General Conditions.</p>
            </div>

          </div>
        </div>
      )}

      {/* -- ADD ITEM FORM --------------------------------------------------- */}
      {showAddForm && (
        <div className="flex-none border-b border-slate-700 bg-slate-800/60 px-6 py-4">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <PlusCircle size={16} className="text-blue-400" />
            Add New {activeTab} Material
          </h3>

          {/* Name + Unit + Price row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wide">Item Name *</label>
              <input type="text" placeholder="e.g. Ice & Water Shield"
                value={newItem.name} onChange={e => setNewItem(f => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wide">Unit</label>
              <select value={newItem.unit} onChange={e => setNewItem(f => ({ ...f, unit: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-blue-500">
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wide">Unit Price ($)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
                <input type="number" min="0" step="0.01" placeholder="0.00"
                  value={newItem.basePrice} onChange={e => setNewItem(f => ({ ...f, basePrice: e.target.value }))}
                  className="w-full pl-7 pr-3 py-2 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-right font-mono" />
              </div>
            </div>
          </div>

          {/* Variants section */}
          <div className="mb-3">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] text-slate-400 font-medium uppercase tracking-wide">
                Variants <span className="text-slate-600 normal-case">(optional -- for items with multiple options)</span>
              </label>
              <button onClick={addVariantRow}
                className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors">
                <Plus size={12} /> Add Variant
              </button>
            </div>
            {newItem.variants.length > 0 && (
              <div className="space-y-2 bg-slate-700/40 rounded-lg p-3">
                {newItem.variants.map((v, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="text" placeholder="Variant name (e.g. Galvalume)"
                      value={v.label} onChange={e => updateVariantRow(i, 'label', e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" />
                    <div className="relative w-28 flex-none">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span>
                      <input type="number" min="0" step="0.01"
                        value={v.price} onChange={e => updateVariantRow(i, 'price', e.target.value)}
                        className="w-full pl-6 pr-2 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white text-right font-mono focus:outline-none focus:border-blue-500" />
                    </div>
                    <button onClick={() => removeVariantRow(i)} className="text-slate-500 hover:text-rose-400 transition-colors flex-none">
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {addError && (
            <p className="text-xs text-rose-400 mb-3 flex items-center gap-1.5">
              <AlertTriangle size={13} /> {addError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button onClick={commitNewItem}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors">
              <Plus size={14} /> Add to {activeTab} List
            </button>
            <button onClick={cancelAdd}
              className="px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-white border border-slate-700 hover:border-slate-500 transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* -- ITEM LIST ------------------------------------------------------ */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
        {items.length === 0 && !showAddForm && (
          <div className="text-center py-20 text-slate-600">
            <Search size={36} className="mx-auto mb-3 opacity-40" />
            <p>{search ? `No materials match "${search}"` : `No items yet -- click Add Item to get started`}</p>
          </div>
        )}

        {items.map(item => {
          const key = `${activeTab}-${item.id}`;
          const isOpen = expanded.has(key);
          const hasVariants = (item.variants?.length ?? 0) > 0;
          const isCustom = item.id.startsWith('custom-');

          return (
            <div key={item.id} className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden group">
              {/* Item row */}
              <div className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => toggle(key)}
                  className="flex-none w-5 h-5 flex items-center justify-center rounded transition-colors text-slate-400 hover:text-white cursor-pointer">
                  {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-white">{item.name}</span>
                    <span className="text-[10px] text-slate-500">/ {item.unit}</span>
                    {hasVariants && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${style.pill}`}>
                        {item.variants!.length} variants
                      </span>
                    )}
                    {isCustom && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-blue-500/20 text-blue-300">custom</span>
                    )}
                  </div>
                  {hasVariants && (
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">Default: {item.selectedVariant}</p>
                  )}
                </div>

                <div className="flex-none flex items-center gap-2">
                  <span className="text-xs text-slate-500 whitespace-nowrap">
                    {hasVariants ? 'Default $' : 'Unit price $'}
                  </span>
                  <input type="number" min="0" step="0.01" value={fmt(item.basePrice)}
                    onChange={e => updateBasePrice(activeTab, item.id, e.target.value)}
                    className="w-24 px-2.5 py-1.5 text-sm text-right bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono" />
                  {/* Delete button */}
                  <button onClick={() => deleteItem(activeTab, item.id)}
                    className="flex-none p-1.5 text-slate-600 hover:text-rose-400 hover:bg-rose-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                    title="Delete item">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {/* Variants panel -- always shown when expanded */}
              {isOpen && (
                <div className={`border-t ${style.variantBorder} ${style.variantBg} px-4 py-3`}>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Variant Prices</p>
                    {addingVariantTo !== key && (
                      <button onClick={() => { setAddingVariantTo(key); setNewVariant({ label: '', price: '0.00' }); }}
                        className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors">
                        <Plus size={12} /> Add Variant
                      </button>
                    )}
                  </div>

                  {/* Existing variants */}
                  {(item.variants ?? []).length === 0 && addingVariantTo !== key && (
                    <p className="text-xs text-slate-600 italic mb-2">No variants yet -- click Add Variant above.</p>
                  )}
                  <div className="space-y-1.5 mb-2">
                    {(item.variants ?? []).map(v => (
                      <div key={v.label} className="flex items-center gap-3 group/vrow">
                        <div className="flex-1 flex items-center gap-2 min-w-0">
                          <span className={`flex-none w-1.5 h-1.5 rounded-full ${item.selectedVariant === v.label ? 'bg-emerald-400' : 'bg-slate-700'}`} />
                          <span className="text-xs text-slate-300 truncate">{v.label}</span>
                          {item.selectedVariant === v.label && (
                            <span className="flex-none text-[9px] bg-emerald-900/50 text-emerald-400 px-1 py-0.5 rounded font-bold">DEFAULT</span>
                          )}
                        </div>
                        <div className="flex-none flex items-center gap-1.5">
                          <span className="text-xs text-slate-500">$</span>
                          <input type="number" min="0" step="0.01" value={fmt(v.price)}
                            onChange={e => updateVariantPrice(activeTab, item.id, v.label, e.target.value)}
                            className="w-24 px-2 py-1 text-sm text-right bg-slate-800/80 border border-slate-700/60 rounded-lg text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono" />
                          <button onClick={() => deleteVariant(activeTab, item.id, v.label)}
                            className="p-1 text-slate-600 hover:text-rose-400 transition-colors opacity-0 group-hover/vrow:opacity-100"
                            title="Remove variant">
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Inline add-variant form */}
                  {addingVariantTo === key && (
                    <div className="mt-2 flex items-center gap-2 bg-slate-800/60 rounded-lg px-3 py-2 border border-slate-700/60">
                      <input type="text" placeholder="Variant name (e.g. Aluminum)"
                        value={newVariant.label}
                        onChange={e => setNewVariant(v => ({ ...v, label: e.target.value }))}
                        onKeyDown={e => { if (e.key === 'Enter') addVariantToItem(activeTab, item.id); if (e.key === 'Escape') setAddingVariantTo(null); }}
                        autoFocus
                        className="flex-1 px-2.5 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 min-w-0" />
                      <div className="relative w-28 flex-none">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span>
                        <input type="number" min="0" step="0.01"
                          value={newVariant.price}
                          onChange={e => setNewVariant(v => ({ ...v, price: e.target.value }))}
                          onKeyDown={e => { if (e.key === 'Enter') addVariantToItem(activeTab, item.id); if (e.key === 'Escape') setAddingVariantTo(null); }}
                          className="w-full pl-6 pr-2 py-1.5 text-sm bg-slate-700 border border-slate-600 rounded-lg text-white text-right font-mono focus:outline-none focus:border-blue-500" />
                      </div>
                      <button onClick={() => addVariantToItem(activeTab, item.id)}
                        className="flex-none px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors">
                        Add
                      </button>
                      <button onClick={() => setAddingVariantTo(null)}
                        className="flex-none p-1.5 text-slate-500 hover:text-white transition-colors">
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* -- STICKY SAVE BAR ------------------------------------------------ */}
      {dirty && (
        <div className="flex-none border-t border-amber-800/40 bg-amber-950/40 backdrop-blur px-6 py-3 flex items-center justify-between">
          <span className="text-sm text-amber-300 flex items-center gap-2">
            <AlertTriangle size={15} /> Prices won't update in the app until you save
          </span>
          <button onClick={handleSave}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors">
            <Save size={14} /> Save All Changes
          </button>
        </div>
      )}
    </div>
  );
};

export default PricingAdmin;