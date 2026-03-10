import React, { useState } from 'react';
import { ProductDefinition } from '../types';
import { ArrowLeft, Plus, Trash2, Save, Package, DollarSign, Ruler, Tag, Edit3 } from 'lucide-react';

interface ProductManagerProps {
  products: ProductDefinition[];
  onUpdateProducts: (products: ProductDefinition[]) => void;
  onBack: () => void;
}

const ProductManager: React.FC<ProductManagerProps> = ({ products, onUpdateProducts, onBack }) => {
  const [isEditing, setIsEditing] = useState<string | null>(null);
  
  // Form State
  const [formData, setFormData] = useState<Partial<ProductDefinition>>({
    name: '',
    category: 'Other',
    coverage: 0,
    unit: 'Each',
    price: 0
  });

  const resetForm = () => {
    setFormData({
      name: '',
      category: 'Other',
      coverage: 0,
      unit: 'Each',
      price: 0
    });
    setIsEditing(null);
  };

  const handleEdit = (product: ProductDefinition) => {
    setIsEditing(product.id);
    setFormData(product);
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Are you sure you want to delete this product?")) {
      onUpdateProducts(products.filter(p => p.id !== id));
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name) return;

    if (isEditing) {
      // Update existing
      onUpdateProducts(products.map(p => p.id === isEditing ? { ...p, ...formData } as ProductDefinition : p));
    } else {
      // Create new
      const newProduct: ProductDefinition = {
        id: crypto.randomUUID(),
        name: formData.name || 'New Product',
        category: formData.category || 'Other',
        coverage: Number(formData.coverage) || 0,
        unit: formData.unit || 'Each',
        price: Number(formData.price) || 0
      } as ProductDefinition;
      onUpdateProducts([...products, newProduct]);
    }
    resetForm();
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6 flex flex-col items-center">
      <div className="max-w-5xl w-full">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center">
            <button onClick={onBack} className="mr-4 p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-white">
              <ArrowLeft size={24} />
            </button>
            <div>
              <h1 className="text-3xl font-bold">Products & Services</h1>
              <p className="text-slate-400">Manage your material catalog and labor rates</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Form */}
          <div className="lg:col-span-1">
            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 sticky top-6">
              <h2 className="text-xl font-bold mb-4 flex items-center">
                {isEditing ? <Edit3 size={20} className="mr-2 text-blue-400"/> : <Plus size={20} className="mr-2 text-emerald-400"/>}
                {isEditing ? 'Edit Product' : 'Add New Product'}
              </h2>
              
              <form onSubmit={handleSave} className="space-y-4">
                
                {/* Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Product / Service Name</label>
                  <div className="relative">
                    <Package size={16} className="absolute left-3 top-3 text-slate-500" />
                    <input 
                      required
                      type="text" 
                      placeholder="e.g. Architectural Shingles"
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-9 pr-3 py-2.5 text-sm focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                {/* Category */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Category</label>
                  <div className="relative">
                    <Tag size={16} className="absolute left-3 top-3 text-slate-500" />
                    <select 
                      value={formData.category}
                      onChange={e => setFormData({...formData, category: e.target.value as any})}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-9 pr-3 py-2.5 text-sm focus:border-blue-500 outline-none appearance-none"
                    >
                      <option value="Shingle">Shingle</option>
                      <option value="Flat">Flat Roof</option>
                      <option value="Metal">Metal</option>
                      <option value="Accessory">Accessory</option>
                      <option value="Labor">Labor</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                   {/* Unit */}
                   <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Unit</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Bundle"
                      value={formData.unit}
                      onChange={e => setFormData({...formData, unit: e.target.value})}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2.5 text-sm focus:border-blue-500 outline-none"
                    />
                  </div>
                  
                  {/* Coverage */}
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Coverage (Sq Ft)</label>
                    <div className="relative">
                       <input 
                        type="number" 
                        min="0"
                        step="0.01"
                        placeholder="0"
                        value={formData.coverage}
                        onChange={e => setFormData({...formData, coverage: parseFloat(e.target.value)})}
                        className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-3 pr-3 py-2.5 text-sm focus:border-blue-500 outline-none"
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-slate-500 pointer-events-none">/unit</span>
                    </div>
                  </div>
                </div>

                {/* Price */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Cost per Unit</label>
                  <div className="relative">
                    <DollarSign size={16} className="absolute left-3 top-3 text-slate-500" />
                    <input 
                      type="number" 
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={formData.price}
                      onChange={e => setFormData({...formData, price: parseFloat(e.target.value)})}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-9 pr-3 py-2.5 text-sm focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 flex gap-3">
                   <button 
                    type="submit"
                    className={`flex-1 py-2.5 rounded-lg font-bold flex items-center justify-center transition-colors ${isEditing ? 'bg-blue-600 hover:bg-blue-500' : 'bg-emerald-600 hover:bg-emerald-500'}`}
                   >
                     <Save size={18} className="mr-2" />
                     {isEditing ? 'Update Product' : 'Add Product'}
                   </button>
                   {isEditing && (
                     <button 
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 rounded-lg font-bold transition-colors"
                     >
                       Cancel
                     </button>
                   )}
                </div>

              </form>
            </div>
          </div>

          {/* Right Column: List */}
          <div className="lg:col-span-2">
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
               <div className="p-4 border-b border-slate-700 bg-slate-750 flex justify-between items-center">
                 <h3 className="font-bold text-slate-300">Product Library</h3>
                 <span className="text-xs bg-slate-900 text-slate-400 px-2 py-1 rounded-full">{products.length} Items</span>
               </div>
               
               <div className="overflow-x-auto">
                 <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-400 uppercase bg-slate-900/50">
                      <tr>
                        <th className="px-6 py-3">Name</th>
                        <th className="px-6 py-3">Category</th>
                        <th className="px-6 py-3 text-right">Coverage</th>
                        <th className="px-6 py-3 text-right">Cost</th>
                        <th className="px-6 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700">
                      {products.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-8 text-center text-slate-500 italic">
                            No products defined. Add one to get started.
                          </td>
                        </tr>
                      ) : (
                        products.map((product) => (
                          <tr key={product.id} className="hover:bg-slate-700/30 transition-colors group">
                            <td className="px-6 py-4 font-medium text-white">
                              {product.name}
                            </td>
                            <td className="px-6 py-4 text-slate-300">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wide
                                ${product.category === 'Shingle' ? 'bg-indigo-900/50 text-indigo-400 border border-indigo-500/30' : 
                                  product.category === 'Flat' ? 'bg-sky-900/50 text-sky-400 border border-sky-500/30' :
                                  product.category === 'Labor' ? 'bg-amber-900/50 text-amber-400 border border-amber-500/30' :
                                  'bg-slate-700 text-slate-400 border border-slate-600'
                                }
                              `}>
                                {product.category}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right text-slate-300 font-mono">
                               {product.coverage > 0 ? (
                                 <span>{product.coverage} <span className="text-slate-500 text-xs">sqft/{product.unit.toLowerCase()}</span></span>
                               ) : (
                                 <span className="text-slate-600">-</span>
                               )}
                            </td>
                            <td className="px-6 py-4 text-right text-emerald-400 font-mono font-medium">
                              {formatCurrency(product.price)}
                              <span className="text-slate-500 text-xs ml-1">/{product.unit}</span>
                            </td>
                            <td className="px-6 py-4 text-right">
                               <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button 
                                    onClick={() => handleEdit(product)}
                                    className="p-1.5 bg-blue-900/30 text-blue-400 hover:bg-blue-900/50 rounded transition-colors"
                                    title="Edit"
                                  >
                                    <Edit3 size={16} />
                                  </button>
                                  <button 
                                    onClick={() => handleDelete(product.id)}
                                    className="p-1.5 bg-red-900/30 text-red-400 hover:bg-red-900/50 rounded transition-colors"
                                    title="Delete"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                               </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                 </table>
               </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default ProductManager;