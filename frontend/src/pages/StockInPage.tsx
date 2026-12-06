import React, { useEffect, useState } from 'react';
import { ScanBarcode, Printer, PlusCircle, CheckCircle2, Sparkles, PackageCheck } from 'lucide-react';
import { apiRequest, formatINR } from '../api/client';
import { ManufacturerScanResponse, Product, StockBatch, Supplier } from '../types/pos';
import { DualBarcodeDigitalTwin3D, TwinPhase } from '../components/three/DualBarcodeDigitalTwin3D';
import { ThermalLabelModal } from '../components/ThermalLabelModal';
import { playScanBeep } from '../utils/sound';

export const StockInPage: React.FC = () => {
  const [mfgInput, setMfgInput] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [scanInfo, setScanInfo] = useState<ManufacturerScanResponse | null>(null);
  const [twinPhase, setTwinPhase] = useState<TwinPhase>('SCAN_MFG');

  // Form fields for receiving batch
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [supplierId, setSupplierId] = useState<string>('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [mfgDate, setMfgDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [stockInDate, setStockInDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [quantity, setQuantity] = useState('20');
  const [paidAmount, setPaidAmount] = useState('');

  const [createdBatches, setCreatedBatches] = useState<StockBatch[]>([]);
  const [printBatch, setPrintBatch] = useState<StockBatch | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  useEffect(() => {
    apiRequest<Product[]>('/products').then(setProducts).catch(console.error);
    apiRequest<Supplier[]>('/suppliers').then((s) => {
      setSuppliers(s);
      if (s.length > 0) setSupplierId(String(s[0].id));
    }).catch(console.error);
    apiRequest<StockBatch[]>('/batches').then((b) => setCreatedBatches(b.slice(0, 8))).catch(console.error);
  }, []);

  const populateFromProduct = (p: Product, mfg?: string, exp?: string, batch?: string) => {
    setSelectedProductId(String(p.id));
    setPurchasePrice(String(p.lastPurchasePrice || ''));
    setSellingPrice(String(p.lastSellingPrice || ''));
    setDiscountPercent(String(p.lastDiscountPercent ?? 0));
    setMfgDate(mfg || p.lastMfgDate || new Date().toISOString().slice(0, 10));
    setExpiryDate(exp || p.lastExpiryDate || '');
    setBatchNumber(batch || `B-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`);
  };

  const handleManufacturerScan = async (codeToScan: string) => {
    const code = codeToScan.trim();
    if (!code) return;
    try {
      const res = await apiRequest<ManufacturerScanResponse>(
        `/scan/manufacturer?code=${encodeURIComponent(code)}`
      );
      setScanInfo(res);
      setTwinPhase('SCAN_MFG');
      if (res.found && res.product) {
        playScanBeep(true);
        populateFromProduct(res.product, res.parsedMfgDate, res.parsedExpiryDate, res.parsedBatchNumber);
        setStatusMsg(
          res.datesEmbeddedInBarcode
            ? `Loaded "${res.product.name}" with Mfg/Expiry auto-extracted from GS1/QR barcode!`
            : `Loaded "${res.product.name}" with remembered pricing & shelf-life defaults.`
        );
      } else {
        playScanBeep(false);
        setStatusMsg(`No product mapped to manufacturer barcode "${res.extractedBarcode}". Add it in Products Master first.`);
      }
    } catch (err) {
      playScanBeep(false);
      setStatusMsg((err as Error).message);
    }
  };

  const handleStockInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) return;
    setSubmitting(true);
    try {
      const qty = Number(quantity);
      const pur = Number(purchasePrice);
      const total = qty * pur;
      const result = await apiRequest<StockBatch[]>('/stock-in', {
        method: 'POST',
        body: JSON.stringify({
          supplierId: supplierId ? Number(supplierId) : null,
          supplierInvoiceNo: supplierInvoiceNo || undefined,
          purchaseDate: stockInDate,
          paidAmount: paidAmount !== '' ? Number(paidAmount) : total,
          items: [
            {
              productId: Number(selectedProductId),
              manufacturerBarcodeScanned: mfgInput || undefined,
              batchNumber,
              mfgDate: mfgDate || null,
              expiryDate: expiryDate || null,
              stockInDate,
              purchasePrice: pur,
              sellingPrice: Number(sellingPrice),
              discountPercent: Number(discountPercent || 0),
              quantity: qty,
            },
          ],
        }),
      });
      playScanBeep(true);
      const newlyCreated = result[0];
      setCreatedBatches((prev) => [newlyCreated, ...prev]);
      setTwinPhase('PRINT_LABEL');
      setPrintBatch(newlyCreated);
      setStatusMsg(`Stock-In saved! Unique store label generated: ${newlyCreated.storeBarcode}`);
      // refresh products so remembered prices update
      apiRequest<Product[]>('/products').then(setProducts).catch(console.error);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedProduct = products.find((p) => String(p.id) === selectedProductId);
  const netPreview = Number(sellingPrice || 0) * (1 - Number(discountPercent || 0) / 100);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white tracking-tight">
          Stock-In &amp; Dual-Barcode Label Generator
        </h2>
        <p className="text-sm text-slate-400">
          Step 1: Scan manufacturer barcode (EAN-13 or GS1-128) → Step 2: Confirm selling price &amp; dates → Step 3: Print
          unique store barcode label.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Scan & Stock-In Form */}
        <div className="xl:col-span-7 space-y-4">
          <div className="glass-panel rounded-2xl p-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-cyan-400 mb-2">
              1. Scan Manufacturer Barcode
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleManufacturerScan(mfgInput);
              }}
              className="flex gap-2.5"
            >
              <input
                type="text"
                value={mfgInput}
                onChange={(e) => setMfgInput(e.target.value)}
                placeholder="Scan EAN-13 (e.g. 8901058852424) or GS1-128 (01)08901058852424(11)261101(17)271101"
                className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border-2 border-cyan-500/40 focus:border-cyan-400 font-mono text-xs text-white outline-none"
              />
              <button
                type="submit"
                className="px-4 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
              >
                <ScanBarcode className="w-4 h-4" />
                Lookup
              </button>
            </form>

            {/* Demo Scan Buttons */}
            <div className="mt-3 flex flex-wrap gap-1.5 items-center">
              <span className="text-[11px] text-slate-400 mr-1">Test Scans:</span>
              <button
                type="button"
                onClick={() => {
                  const code = '(01)08901058852424(11)261101(17)271101(10)TEA-DEC';
                  setMfgInput(code);
                  handleManufacturerScan(code);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-500/30 text-[11px] text-cyan-300 font-mono hover:bg-slate-800"
              >
                GS1-128 Tata Tea (Auto Dates)
              </button>
              <button
                type="button"
                onClick={() => {
                  const code = '8901725121105';
                  setMfgInput(code);
                  handleManufacturerScan(code);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-300 font-mono hover:bg-slate-800"
              >
                EAN-13 Atta 5kg (Remembered)
              </button>
              <button
                type="button"
                onClick={() => {
                  const code = '8901262010016';
                  setMfgInput(code);
                  handleManufacturerScan(code);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-300 font-mono hover:bg-slate-800"
              >
                EAN-13 Amul Milk 1L
              </button>
            </div>

            {statusMsg && (
              <div className="mt-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                {statusMsg}
              </div>
            )}
          </div>

          <form onSubmit={handleStockInSubmit} className="glass-panel rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-emerald-400" />
              2. Batch Pricing, Dates &amp; Supplier Entry
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Product</label>
                <select
                  required
                  value={selectedProductId}
                  onChange={(e) => {
                    const prod = products.find((p) => String(p.id) === e.target.value);
                    if (prod) populateFromProduct(prod);
                    else setSelectedProductId('');
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white outline-none focus:border-emerald-500"
                >
                  <option value="">Select Product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.manufacturerBarcode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Supplier</label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white outline-none focus:border-emerald-500"
                >
                  <option value="">Direct / Walk-in Purchase</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Supplier Invoice Ref</label>
                <input
                  value={supplierInvoiceNo}
                  onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                  placeholder="e.g. MTR-9012"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Batch Number</label>
                <input
                  required
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder="e.g. B-261206"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Mfg Date</label>
                <input
                  type="date"
                  value={mfgDate}
                  onChange={(e) => setMfgDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Stock-In Date</label>
                <input
                  type="date"
                  required
                  value={stockInDate}
                  onChange={(e) => setStockInDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Quantity Received</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Purchase Cost / Unit (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Selling Price / MRP (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Store Label Discount (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={90}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Supplier Paid Now (₹) <span className="text-slate-500">(blank = full paid)</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder={String((Number(quantity || 0) * Number(purchasePrice || 0)).toFixed(2))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                Store Label Net Price:{' '}
                <span className="font-mono font-bold text-emerald-400">{formatINR(netPreview)}</span>
              </div>
              <button
                type="submit"
                disabled={submitting || !selectedProductId}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                {submitting ? 'Generating Store Label...' : 'Save Stock-In & Generate Store Label'}
              </button>
            </div>
          </form>
        </div>

        {/* Right: 3D Dual-Barcode Digital Twin + Recently Generated Labels */}
        <div className="xl:col-span-5 space-y-4">
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-white text-sm">Live 3D Label &amp; Package Preview</h3>
                <p className="text-[11px] text-slate-400">
                  {twinPhase === 'SCAN_MFG'
                    ? 'Inspecting Manufacturer Barcode Face'
                    : 'Applying Generated Abhitechdecrypt Store Label'}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setTwinPhase('SCAN_MFG')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    twinPhase === 'SCAN_MFG' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Mfg Face
                </button>
                <button
                  onClick={() => setTwinPhase('PRINT_LABEL')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    twinPhase === 'PRINT_LABEL' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Store Label
                </button>
              </div>
            </div>

            <div className="h-[270px]">
              <DualBarcodeDigitalTwin3D
                phase={twinPhase}
                productName={selectedProduct?.name || createdBatches[0]?.productName}
                manufacturerBarcode={selectedProduct?.manufacturerBarcode || scanInfo?.extractedBarcode}
                storeBarcode={createdBatches[0]?.storeBarcode}
                sellingPrice={Number(sellingPrice || createdBatches[0]?.sellingPrice || 100)}
                discountPercent={Number(discountPercent || 0)}
                netPrice={netPreview || createdBatches[0]?.netSellingPrice || 100}
                mfgDate={mfgDate}
                expiryDate={expiryDate}
              />
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5">
            <h3 className="font-bold text-white text-sm mb-3 flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-emerald-400" />
              Recent Store Labels (Print / Reprint)
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {createdBatches.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{b.productName}</div>
                    <div className="text-[11px] font-mono text-emerald-400">
                      {b.storeBarcode} · ₹{b.netSellingPrice.toFixed(2)} · Qty {b.remainingQuantity}
                    </div>
                  </div>
                  <button
                    onClick={() => setPrintBatch(b)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-xs font-semibold text-slate-200 flex items-center gap-1.5 shrink-0 transition"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Reprint ({b.labelPrintedCount})
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ThermalLabelModal
        batch={printBatch}
        onClose={() => setPrintBatch(null)}
        onPrinted={(updated) =>
          setCreatedBatches((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
        }
      />
    </div>
  );
};
