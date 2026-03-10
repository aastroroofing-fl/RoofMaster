import React, { useState, useEffect } from 'react';
import { CustomerInfo, RepairData, RoofConditionEntry } from '../types';
import { ArrowLeft, Printer, FileDown, Edit3 } from 'lucide-react';
import { loadProposalDefaults, ProposalDefaults } from '../pricingConfig';

const AASTRO_LOGO = "data:image/jpeg;base64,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";

interface RepairProposalProps {
  customerInfo: CustomerInfo;
  repairData: RepairData;
  conditionEntries?: RoofConditionEntry[];
  onBack: () => void;
}

const formatCurrency = (val: number) => val.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

const RepairProposal: React.FC<RepairProposalProps> = ({ customerInfo, repairData, conditionEntries, onBack }) => {
  const [proposal, setProposal] = useState<ProposalDefaults>(() => loadProposalDefaults());
  const laborTotal = repairData.hours * repairData.hourlyRate;
  const materialsTotal = repairData.materials.reduce((sum, m) => sum + m.quantity * m.unitPrice, 0);
  const grandTotal = laborTotal + materialsTotal;
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  // Editable scope text
  const [scopeText, setScopeText] = useState('');
  const [isEditingScope, setIsEditingScope] = useState(false);

  // Generate scope on mount
  useEffect(() => {
    let text = "SCOPE OF REPAIR WORK:\n";
    text += `After inspecting the property at ${customerInfo.address}, Aastro Roofing proposes to furnish all necessary materials, labor, supervision, and equipment for the following repair:\n\n`;
    if (repairData.workDescription) {
      text += repairData.workDescription + "\n\n";
    }
    if (repairData.materials.length > 0) {
      text += "MATERIALS:\n";
      repairData.materials.forEach(m => {
        if (m.name && m.quantity > 0) {
          text += `• ${m.name} — ${m.quantity} ${m.unit}\n`;
        }
      });
    }
    setScopeText(text);
  }, []);

  const handlePrint = () => setTimeout(() => window.print(), 100);

  const handleCSVExport = () => {
    const rows: string[][] = [];
    rows.push(['Category', 'Description', 'Qty', 'Unit', 'Total']);
    rows.push(['Labor', 'Repair Labor', String(repairData.hours), 'Hours', laborTotal.toFixed(2)]);
    repairData.materials.forEach(m => {
      rows.push(['Material', m.name, String(m.quantity), m.unit, (m.quantity * m.unitPrice).toFixed(2)]);
    });
    rows.push([]);
    rows.push(['', '', '', 'TOTAL', grandTotal.toFixed(2)]);
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${customerInfo.name.replace(/[^a-zA-Z0-9]/g, '_')}_repair_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const containerClass = "h-screen bg-slate-900 text-slate-100 overflow-y-auto pb-32 print:bg-white print:overflow-visible print:h-auto print:pb-0";

  return (
    <div className={containerClass} style={{ scrollbarWidth: 'thin', scrollbarColor: '#475569 #1e293b' }}>
      <style>{`
        .repair-proposal-scroll::-webkit-scrollbar { width: 8px; }
        .repair-proposal-scroll::-webkit-scrollbar-track { background: #1e293b; }
        .repair-proposal-scroll::-webkit-scrollbar-thumb { background: #475569; border-radius: 4px; min-height: 60px; }
        .repair-proposal-scroll::-webkit-scrollbar-thumb:hover { background: #64748b; }
        @media print {
          @page { size: portrait; margin: 0.5in; }
          .no-print { display: none !important; }
          body { background: white; }
        }
      `}</style>

      {/* Toolbar */}
      <div className="no-print bg-slate-800 border-b border-slate-700 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-slate-400 hover:text-white px-3 py-1.5 text-sm flex items-center transition-colors">
            <ArrowLeft size={16} className="mr-1" /> Back
          </button>
          <span className="text-sm text-slate-500 hidden sm:inline">Repair Proposal — {customerInfo.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleCSVExport}
            className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-transform hover:scale-105">
            <FileDown size={16} /> CSV
          </button>
          <button onClick={handlePrint}
            className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-transform hover:scale-105">
            <Printer size={16} /> Print
          </button>
        </div>
      </div>

      {/* ── Editor controls (no-print) ── */}
      <div className="no-print max-w-4xl mx-auto px-4 py-4">
        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 mb-4">
          <div className="flex justify-between items-center mb-2">
            <label className="block text-sm font-bold text-slate-400 uppercase">Edit Scope Text</label>
            <button onClick={() => setIsEditingScope(!isEditingScope)} className="text-xs text-blue-400 flex items-center hover:text-blue-300">
              <Edit3 size={12} className="mr-1" /> {isEditingScope ? 'Done' : 'Edit'}
            </button>
          </div>
          {isEditingScope ? (
            <textarea
              value={scopeText}
              onChange={e => setScopeText(e.target.value)}
              className="w-full h-48 bg-slate-900 border border-slate-600 rounded p-2 text-xs text-slate-300 font-mono"
            />
          ) : (
            <div className="w-full max-h-32 bg-slate-900/50 border border-slate-700 rounded p-3 text-xs text-slate-400 overflow-y-auto whitespace-pre-wrap">
              {scopeText}
            </div>
          )}
        </div>

        <div className="flex justify-between items-center bg-slate-800 rounded-xl border border-slate-700 p-4">
          <div className="text-2xl font-bold text-emerald-400">{formatCurrency(grandTotal)}</div>
          <button onClick={handlePrint} className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-bold flex items-center shadow-lg hover:scale-105 transition-transform">
            <Printer size={18} className="mr-2" /> Print Proposal
          </button>
        </div>
      </div>

      {/* ── Printable Proposal Document ── */}
      <div className="max-w-[8.5in] mx-auto bg-white text-black shadow-2xl my-4 print:shadow-none print:my-0"
        style={{ fontFamily: 'Georgia, serif', minHeight: '11in', padding: '0.6in' }}>

        {/* Header */}
        <div className="flex justify-between items-start mb-6 pb-4 border-b-2 border-gray-800">
          <div>
            <img src={AASTRO_LOGO} alt="Aastro Roofing" className="h-20 w-auto object-contain" />
          </div>
          <div className="text-right text-xs text-gray-600">
            <div className="font-bold text-sm text-gray-900">{proposal.companyName || 'Aastro Roofing'}</div>
            {proposal.address && proposal.address.split('\\n').map((line, i) => (
              <span key={i}>{line}{i < proposal.address.split('\\n').length - 1 && <br />}</span>
            ))}
            {proposal.licenseNumber && <><br />License: {proposal.licenseNumber}</>}
            <div className="text-sm font-bold text-blue-900 mt-1">{proposal.phone}</div>
            <div className="text-xs text-gray-500">{proposal.website}</div>
          </div>
        </div>

        {/* Title */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-blue-900 uppercase tracking-wide">Roof Repair Proposal</h1>
          <p className="text-sm text-gray-500 mt-1">{today}</p>
        </div>

        {/* Customer Info */}
        <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-200">
          <h2 className="text-xs font-bold text-gray-500 uppercase mb-2">Prepared For</h2>
          <div className="text-sm">
            <div className="font-bold text-gray-900">{customerInfo.name}</div>
            <div className="text-gray-600">{customerInfo.address}</div>
            {customerInfo.phone && <div className="text-gray-600">{customerInfo.phone}</div>}
            {customerInfo.email && <div className="text-gray-600">{customerInfo.email}</div>}
          </div>
        </div>

        {/* Scope of Work */}
        <div className="mb-6">
          <h2 className="text-sm font-bold text-blue-900 uppercase border-b border-gray-300 pb-1 mb-3">Scope of Work</h2>
          <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{scopeText}</div>
        </div>

        {/* Pricing Table — NO hourly rate shown */}
        <div className="mb-6">
          <h2 className="text-sm font-bold text-blue-900 uppercase border-b border-gray-300 pb-1 mb-3">Pricing</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-100">
                <th className="text-left px-3 py-2 text-xs font-bold text-gray-600">Description</th>
                <th className="text-right px-3 py-2 text-xs font-bold text-gray-600">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-200">
                <td className="px-3 py-2">Labor</td>
                <td className="px-3 py-2 text-right font-mono font-bold">{formatCurrency(laborTotal)}</td>
              </tr>
              {repairData.materials.filter(m => m.name && m.quantity > 0).map(m => (
                <tr key={m.id} className="border-b border-gray-200">
                  <td className="px-3 py-2">{m.name} <span className="text-gray-400 text-xs">({m.quantity} {m.unit})</span></td>
                  <td className="px-3 py-2 text-right font-mono">{formatCurrency(m.quantity * m.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Grand Total */}
        <div className="bg-blue-900 text-white rounded-lg p-5 mb-8 flex justify-between items-center">
          <div className="text-sm font-medium uppercase tracking-wider">Total Estimated Cost</div>
          <div className="text-3xl font-black">{formatCurrency(grandTotal)}</div>
        </div>

        {/* Payment Terms */}
        {proposal.paymentMilestones && proposal.paymentMilestones.length > 0 && (
          <div className="mb-6">
            <h2 className="text-sm font-bold text-blue-900 uppercase border-b border-gray-300 pb-1 mb-3">Payment Schedule</h2>
            <table className="w-full text-sm">
              <tbody>
                {proposal.paymentMilestones.map((m, i) => (
                  <tr key={i} className="border-b border-gray-200">
                    <td className="px-3 py-2">{m.label}</td>
                    <td className="px-3 py-2 text-right font-mono">{m.pct}%</td>
                    <td className="px-3 py-2 text-right font-mono font-bold">{formatCurrency(grandTotal * m.pct / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Roof Condition Report */}
        {conditionEntries && conditionEntries.length > 0 && (
          <div className="page-break">
            <h2 className="bg-gray-800 text-white px-3 py-1.5 font-bold uppercase text-xs mb-4 text-center">Roof Condition Report</h2>
            {conditionEntries.map((entry, idx) => (
              <div key={entry.id} className="mb-6 break-inside-avoid">
                <div className={`grid gap-2 mb-2 ${entry.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  {entry.images.map((img, i) => (
                    <img key={i} src={img} alt={`Condition ${idx + 1}-${i + 1}`} className="w-full rounded border border-gray-300 object-cover" style={{ maxHeight: entry.images.length === 1 ? '350px' : '200px' }} />
                  ))}
                </div>
                {entry.description && (
                  <p className="text-xs text-gray-700 italic mt-1 border-l-2 border-gray-400 pl-2">{entry.description}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Signatures */}
        <div className="mt-auto pt-6 border-t-2 border-gray-800">
          <div className="grid grid-cols-2 gap-12">
            <div>
              <div className="border-b border-black h-8" />
              <div className="flex justify-between mt-1 text-[10px] font-bold uppercase">
                <span>{proposal.companyName || 'Aastro Roofing'}</span><span>Date</span>
              </div>
            </div>
            <div>
              <div className="border-b border-black h-8" />
              <div className="flex justify-between mt-1 text-[10px] font-bold uppercase">
                <span>Owner Acceptance</span><span>Date</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RepairProposal;