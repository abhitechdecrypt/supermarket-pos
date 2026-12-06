import React, { useEffect, useState } from 'react';
import { Package, Printer, Plus, Search, AlertTriangle, Clock, Tags, Edit3 } from 'lucide-react';
import { apiRequest, formatINR } from '../api/client';
import { Category, Product, Role, StockBatch } from '../types/pos';
import { ThermalLabelModal } from '../components/ThermalLabelModal';

interface InventoryPageProps {
  role: Role;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({ role }) => {
  const [tab, setTab] = useState<'batches' | 'products' | 'categories'>('batches');
  const [batches, setBatches] = useState<StockBatch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'LOW_STOCK' | 'NEAR_EXPIRY' | 'EXPIRED'>('ALL');
  const [search, setSearch] = useState('');
  const [printBatch, setPrintBatch] = useState<StockBatch | null>(null);

  // New/Edit Product modal state
  const [showProdModal, setShowProdModal] = useState(false);
  const [editProdId, setEditProdId] = useState<number | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    categoryId: '',
    brand: '',
    unit: 'PCS',
    hsnCode: '',
    gstRate: '5',
    manufacturerBarcode: '',
    minStockThreshold: '10',
    lastPurchasePrice: '',
    lastSellingPrice: '',
    lastDiscountPercent: '0',
    shelfLifeDays: '180',
  });

  // New Category form
  const [catName, setCatName] = useState('');
  const [catAisle, setCatAisle] = useState('C2');
  const [catColor, setCatColor] = useState('#10b981');

  const loadAll = () => {
    apiRequest<StockBatch[]>('/batches').then(setBatches).catch(console.error);
    apiRequest<Product[]>('/products').then(setProducts).catch(console.error);
    apiRequest<Category[]>('/categories').then((c) => {
      setCategories(c);
      if (c.length > 0 && !prodForm.categoryId) {
        setProdForm((f) => ({ ...f, categoryId: String(c[0].id) }));
      }
    }).catch(console.error);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredBatches = batches.filter((b) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      b.productName.toLowerCase().includes(q) ||
      b.storeBarcode.toLowerCase().includes(q) ||
      b.manufacturerBarcode.toLowerCase().includes(q) ||
      b.batchNumber.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filter === 'NEAR_EXPIRY') return b.expiryStatus === 'NEAR_EXPIRY' && b.remainingQuantity > 0;
    if (filter === 'EXPIRED') return b.expiryStatus === 'EXPIRED' && b.remainingQuantity > 0;
    if (filter === 'LOW_STOCK') {
      const prod = products.find((p) => p.id === b.productId);
      return prod?.lowStock;
    }
    return true;
  });

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: prodForm.name,
        categoryId: Number(prodForm.categoryId),
        brand: prodForm.brand,
        unit: prodForm.unit,
        hsnCode: prodForm.hsnCode,
        gstRate: Number(prodForm.gstRate),
        manufacturerBarcode: prodForm.manufacturerBarcode,
        minStockThreshold: Number(prodForm.minStockThreshold || 10),
        lastPurchasePrice: prodForm.lastPurchasePrice ? Number(prodForm.lastPurchasePrice) : 0,
        lastSellingPrice: prodForm.lastSellingPrice ? Number(prodForm.lastSellingPrice) : 0,
        lastDiscountPercent: Number(prodForm.lastDiscountPercent || 0),
        shelfLifeDays: prodForm.shelfLifeDays ? Number(prodForm.shelfLifeDays) : null,
      };
      if (editProdId) {
        await apiRequest(`/products/${editProdId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/products', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowProdModal(false);
      setEditProdId(null);
      loadAll();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, aisleCode: catAisle, colorHex: catColor }),
      });
      setCatName('');
      loadAll();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleAdjustStock = async (batch: StockBatch) => {
    const val = prompt(`Adjust remaining stock for ${batch.productName} (${batch.storeBarcode}):`, String(batch.remainingQuantity));
    if (val === null) return;
    const qty = Number(val);
    if (Number.isNaN(qty) || qty < 0) return;
    try {
      await apiRequest(`/batches/${batch.id}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({ remainingQuantity: qty }),
      });
      loadAll();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            Inventory Tracking &amp; Product Master
          </h2>
          <p className="text-sm text-slate-400">
            Batch-wise live stock, expiry &amp; low-stock alerts, store label reprinting, and SKU catalog.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'batches', label: 'Live Batches & Alerts', icon: Clock },
            { id: 'products', label: 'Product Master', icon: Package },
            { id: 'categories', label: 'Categories & Aisles', icon: Tags },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as 'batches' | 'products' | 'categories')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                  tab === t.id
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'batches' && (
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by product, store barcode (ADM...), mfg barcode, or batch..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'ALL', label: 'All Batches' },
                { id: 'LOW_STOCK', label: 'Low Stock SKUs' },
                { id: 'NEAR_EXPIRY', label: 'Near Expiry (≤30d)' },
                { id: 'EXPIRED', label: 'Expired' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id as typeof filter)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                    filter === f.id
                      ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Product &amp; Dual Barcodes</th>
                  <th className="px-3 py-3">Batch / Dates</th>
                  <th className="px-3 py-3 text-right">Buy / Sell (Net)</th>
                  <th className="px-3 py-3 text-center">Stock</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredBatches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{b.productName}</div>
                      <div className="text-[11px] font-mono text-emerald-400">
                        Store: {b.storeBarcode} <span className="text-slate-500">| Mfg: {b.manufacturerBarcode}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-300">
                      <div>Batch: {b.batchNumber}</div>
                      <div className="text-slate-400">
                        In: {b.stockInDate} · Exp: {b.expiryDate || 'N/A'}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono">
                      <div className="text-slate-400">Buy {formatINR(b.purchasePrice)}</div>
                      <div className="font-bold text-emerald-400">Sell {formatINR(b.netSellingPrice)}</div>
                    </td>
                    <td className="px-3 py-3 text-center font-mono">
                      <span className="text-sm font-bold text-white">{b.remainingQuantity}</span>
                      <span className="text-slate-500">/{b.initialQuantity}</span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      {b.expiryStatus === 'EXPIRED' ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                          EXPIRED
                        </span>
                      ) : b.expiryStatus === 'NEAR_EXPIRY' ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                          {b.daysToExpiry}d LEFT
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                          HEALTHY
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => setPrintBatch(b)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 transition"
                      >
                        <Printer className="w-3 h-3" />
                        Label
                      </button>
                      {role === 'ADMIN' && (
                        <button
                          onClick={() => handleAdjustStock(b)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                        >
                          Adjust
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm">Product &amp; Manufacturer Barcode Master</h3>
            <button
              onClick={() => {
                setEditProdId(null);
                setProdForm({
                  name: '',
                  categoryId: categories[0] ? String(categories[0].id) : '',
                  brand: '',
                  unit: 'PCS',
                  hsnCode: '',
                  gstRate: '5',
                  manufacturerBarcode: '',
                  minStockThreshold: '10',
                  lastPurchasePrice: '',
                  lastSellingPrice: '',
                  lastDiscountPercent: '0',
                  shelfLifeDays: '180',
                });
                setShowProdModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Product SKU
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Item / Brand</th>
                  <th className="px-3 py-3">Category / Aisle</th>
                  <th className="px-3 py-3">Mfg Barcode</th>
                  <th className="px-3 py-3 text-right">GST</th>
                  <th className="px-3 py-3 text-right">Last Sell</th>
                  <th className="px-3 py-3 text-center">Live Stock</th>
                  <th className="px-4 py-3 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{p.name}</div>
                      <div className="text-[11px] text-slate-400">{p.brand} · Unit: {p.unit}</div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[11px]">
                        {p.aisleCode} · {p.categoryName}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-cyan-300">{p.manufacturerBarcode}</td>
                    <td className="px-3 py-3 text-right font-mono">{p.gstRate}%</td>
                    <td className="px-3 py-3 text-right font-mono">{formatINR(p.lastSellingPrice)}</td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold ${
                          p.lowStock
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {p.totalStock} {p.lowStock && <AlertTriangle className="w-3 h-3 inline ml-0.5" />}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          setEditProdId(p.id);
                          setProdForm({
                            name: p.name,
                            categoryId: String(p.categoryId),
                            brand: p.brand,
                            unit: p.unit,
                            hsnCode: p.hsnCode || '',
                            gstRate: String(p.gstRate),
                            manufacturerBarcode: p.manufacturerBarcode,
                            minStockThreshold: String(p.minStockThreshold),
                            lastPurchasePrice: String(p.lastPurchasePrice || ''),
                            lastSellingPrice: String(p.lastSellingPrice || ''),
                            lastDiscountPercent: String(p.lastDiscountPercent || 0),
                            shelfLifeDays: String(p.shelfLifeDays || ''),
                          });
                          setShowProdModal(true);
                        }}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <form onSubmit={handleSaveCategory} className="md:col-span-4 glass-panel rounded-2xl p-5 space-y-3 h-fit">
            <h3 className="font-bold text-white text-sm">Add Store Category &amp; Aisle</h3>
            <input
              required
              placeholder="Category Name (e.g. Frozen Foods)"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Aisle (e.g. C2)"
                value={catAisle}
                onChange={(e) => setCatAisle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
              <input
                type="color"
                value={catColor}
                onChange={(e) => setCatColor(e.target.value)}
                className="w-full h-9 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
              Create Category
            </button>
          </form>

          <div className="md:col-span-8 glass-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {categories.map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
                <div className="w-3 h-10 rounded-full" style={{ backgroundColor: c.colorHex }} />
                <div>
                  <div className="font-bold text-white text-sm">{c.name}</div>
                  <div className="text-xs font-mono text-slate-400">Aisle {c.aisleCode}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product Modal */}
      {showProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSaveProduct} className="glass-panel rounded-2xl max-w-lg w-full p-6 space-y-3.5">
            <h3 className="text-lg font-bold text-white">{editProdId ? 'Edit Product SKU' : 'New Product SKU'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Product Name"
                value={prodForm.name}
                onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <select
                value={prodForm.categoryId}
                onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input
                required
                placeholder="Brand"
                value={prodForm.brand}
                onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                required
                placeholder="Manufacturer Barcode (EAN-13)"
                value={prodForm.manufacturerBarcode}
                onChange={(e) => setProdForm({ ...prodForm, manufacturerBarcode: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
              />
              <select
                value={prodForm.unit}
                onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              >
                {['PCS', 'PACK', 'KG', 'G', 'L', 'ML', 'BOTTLE', 'BOX'].map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
              <select
                value={prodForm.gstRate}
                onChange={(e) => setProdForm({ ...prodForm, gstRate: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              >
                {['0', '5', '12', '18', '28'].map((g) => (
                  <option key={g} value={g}>GST {g}%</option>
                ))}
              </select>
              <input
                placeholder="HSN Code"
                value={prodForm.hsnCode}
                onChange={(e) => setProdForm({ ...prodForm, hsnCode: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
              />
              <input
                type="number"
                placeholder="Min Stock Alert"
                value={prodForm.minStockThreshold}
                onChange={(e) => setProdForm({ ...prodForm, minStockThreshold: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProdModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      <ThermalLabelModal
        batch={printBatch}
        onClose={() => setPrintBatch(null)}
        onPrinted={(updated) => setBatches((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
      />
    </div>
  );
};
