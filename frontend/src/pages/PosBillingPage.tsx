import React, { useEffect, useRef, useState } from 'react';
import {
  ScanBarcode,
  Trash2,
  Plus,
  Minus,
  CreditCard,
  Banknote,
  Smartphone,
  UserPlus,
  Printer,
  CheckCircle2,
  AlertTriangle,
  History,
} from 'lucide-react';
import { apiRequest, formatINR } from '../api/client';
import { Customer, PaymentMode, Sale, StockBatch, StoreInfo, StoreScanResponse } from '../types/pos';
import { playCheckoutChime, playScanBeep } from '../utils/sound';
import { ThermalReceiptModal } from '../components/ThermalReceiptModal';

interface CartLine {
  batch: StockBatch;
  quantity: number;
  overrideDiscountPercent: number;
}

interface PosBillingPageProps {
  storeInfo: StoreInfo | null;
}

export const PosBillingPage: React.FC<PosBillingPageProps> = ({ storeInfo }) => {
  const [scanInput, setScanInput] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [batches, setBatches] = useState<StockBatch[]>([]);
  const [salesHistory, setSalesHistory] = useState<Sale[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [scanBanner, setScanBanner] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
  const [showQuickCust, setShowQuickCust] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');

  const scannerRef = useRef<HTMLInputElement | null>(null);

  const loadData = () => {
    apiRequest<Customer[]>('/customers').then(setCustomers).catch(console.error);
    apiRequest<StockBatch[]>('/batches').then(setBatches).catch(console.error);
    apiRequest<Sale[]>('/sales').then(setSalesHistory).catch(console.error);
  };

  useEffect(() => {
    loadData();
    scannerRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        scannerRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        setCart([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleScanCode = async (codeToScan: string) => {
    const code = codeToScan.trim();
    if (!code) return;
    try {
      const res = await apiRequest<StoreScanResponse>(`/scan/store?code=${encodeURIComponent(code)}`);
      if (!res.found || !res.batch) {
        playScanBeep(false);
        setScanBanner({ type: 'err', text: res.warningMessage || 'Barcode not found' });
        setScanInput('');
        return;
      }

      const b = res.batch;
      if (b.remainingQuantity <= 0) {
        playScanBeep(false);
        setScanBanner({ type: 'err', text: `${b.productName} (${b.storeBarcode}) is out of stock!` });
        setScanInput('');
        return;
      }

      setCart((prev) => {
        const existing = prev.find((l) => l.batch.id === b.id);
        if (existing) {
          if (existing.quantity + 1 > b.remainingQuantity) {
            playScanBeep(false);
            setScanBanner({ type: 'warn', text: `Max available batch stock (${b.remainingQuantity}) reached.` });
            return prev;
          }
          playScanBeep(true);
          return prev.map((l) => (l.batch.id === b.id ? { ...l, quantity: l.quantity + 1 } : l));
        }
        playScanBeep(true);
        return [...prev, { batch: b, quantity: 1, overrideDiscountPercent: b.discountPercent }];
      });

      setScanBanner({
        type: res.warningMessage ? 'warn' : 'ok',
        text: res.warningMessage
          ? `${b.productName} added — ${res.warningMessage}`
          : `Added ${b.productName} [${b.storeBarcode}] @ ₹${b.netSellingPrice.toFixed(2)}`,
      });
      setScanInput('');
      scannerRef.current?.focus();
    } catch (err) {
      playScanBeep(false);
      setScanBanner({ type: 'err', text: (err as Error).message });
    }
  };

  // Totals
  const totals = cart.reduce(
    (acc, line) => {
      const gross = line.batch.sellingPrice * line.quantity;
      const disc = (gross * line.overrideDiscountPercent) / 100;
      const net = gross - disc;
      const gstRate = line.batch.gstRate;
      const taxable = net / (1 + gstRate / 100);
      const gst = net - taxable;
      return {
        subtotal: acc.subtotal + gross,
        discount: acc.discount + disc,
        taxable: acc.taxable + taxable,
        gst: acc.gst + gst,
        grand: acc.grand + net,
      };
    },
    { subtotal: 0, discount: 0, taxable: 0, gst: 0, grand: 0 }
  );

  useEffect(() => {
    if (paymentMode === 'CREDIT') {
      setAmountPaid('0');
    } else {
      setAmountPaid(totals.grand.toFixed(2));
    }
  }, [totals.grand, paymentMode]);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setProcessing(true);
    try {
      const sale = await apiRequest<Sale>('/sales', {
        method: 'POST',
        body: JSON.stringify({
          customerId: selectedCustomerId ? Number(selectedCustomerId) : null,
          paymentMode,
          amountPaid: Number(amountPaid || 0),
          items: cart.map((l) => ({
            stockBatchId: l.batch.id,
            quantity: l.quantity,
            overrideDiscountPercent: l.overrideDiscountPercent,
          })),
        }),
      });
      playCheckoutChime();
      setCart([]);
      setScanBanner({ type: 'ok', text: `Invoice ${sale.invoiceNumber} completed! Stock deducted.` });
      setReceiptSale(sale);
      loadData();
    } catch (err) {
      playScanBeep(false);
      setScanBanner({ type: 'err', text: (err as Error).message });
    } finally {
      setProcessing(false);
    }
  };

  const handleQuickAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiRequest<Customer>('/customers', {
        method: 'POST',
        body: JSON.stringify({ name: newCustName, phone: newCustPhone }),
      });
      setCustomers((prev) => [...prev, created]);
      setSelectedCustomerId(String(created.id));
      setShowQuickCust(false);
      setNewCustName('');
      setNewCustPhone('');
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const activeBatches = batches.filter((b) => b.remainingQuantity > 0).slice(0, 6);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Scanner + Active Cart */}
        <div className="xl:col-span-8 space-y-4">
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                  <ScanBarcode className="w-5 h-5 text-emerald-400" />
                  Fast Barcode POS Checkout
                </h2>
                <p className="text-xs text-slate-400">
                  Scan store label (<span className="font-mono text-emerald-300">ADM...</span>) · Shortcuts:{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px]">F2</kbd> Focus Scanner ·{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px]">F4</kbd> Clear Cart
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleScanCode(scanInput);
              }}
              className="flex gap-2.5"
            >
              <input
                ref={scannerRef}
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Scan Store Label Barcode (e.g. ADM2612061001) and press Enter..."
                className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border-2 border-emerald-500/40 focus:border-emerald-400 text-white font-mono text-sm outline-none transition"
              />
              <button
                type="submit"
                className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition"
              >
                Add Item
              </button>
            </form>

            {/* Quick Simulator Pills for Demo / Testing without physical USB scanner */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-1">Quick Test Scan:</span>
              {activeBatches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleScanCode(b.storeBarcode)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] text-slate-300 hover:text-emerald-300 font-mono transition"
                >
                  {b.storeBarcode} · {b.productName.split(' ').slice(0, 2).join(' ')}
                </button>
              ))}
            </div>

            {scanBanner && (
              <div
                className={`mt-3 px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2 border ${
                  scanBanner.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : scanBanner.type === 'warn'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {scanBanner.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                {scanBanner.text}
              </div>
            )}
          </div>

          {/* Cart Table */}
          <div className="glass-panel rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-white">Active Bill Items ({cart.length})</span>
              {cart.length > 0 && (
                <button onClick={() => setCart([])} className="text-xs text-rose-400 hover:underline">
                  Clear Cart
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                Scan a store label barcode above to begin billing.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/60 text-slate-400 uppercase">
                    <tr>
                      <th className="px-4 py-3">Item &amp; Store Label</th>
                      <th className="px-3 py-3 text-right">MRP</th>
                      <th className="px-3 py-3 text-center">Disc %</th>
                      <th className="px-3 py-3 text-center">Qty</th>
                      <th className="px-3 py-3 text-right">GST</th>
                      <th className="px-4 py-3 text-right">Net Total</th>
                      <th className="px-3 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {cart.map((line) => {
                      const gross = line.batch.sellingPrice * line.quantity;
                      const net = gross * (1 - line.overrideDiscountPercent / 100);
                      return (
                        <tr key={line.batch.id} className="hover:bg-slate-900/40">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-white">{line.batch.productName}</div>
                            <div className="text-[11px] font-mono text-emerald-400">
                              {line.batch.storeBarcode} · Batch {line.batch.batchNumber} · Avail {line.batch.remainingQuantity}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono">₹{line.batch.sellingPrice.toFixed(2)}</td>
                          <td className="px-3 py-3 text-center">
                            <input
                              type="number"
                              min={0}
                              max={90}
                              value={line.overrideDiscountPercent}
                              onChange={(e) => {
                                const val = Math.max(0, Math.min(90, Number(e.target.value)));
                                setCart((prev) =>
                                  prev.map((l) => (l.batch.id === line.batch.id ? { ...l, overrideDiscountPercent: val } : l))
                                );
                              }}
                              className="w-14 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-center font-mono text-white"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() =>
                                  setCart((prev) =>
                                    prev
                                      .map((l) => (l.batch.id === line.batch.id ? { ...l, quantity: l.quantity - 1 } : l))
                                      .filter((l) => l.quantity > 0)
                                  )
                                }
                                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-6 text-center font-mono font-bold text-white">{line.quantity}</span>
                              <button
                                onClick={() =>
                                  setCart((prev) =>
                                    prev.map((l) =>
                                      l.batch.id === line.batch.id && l.quantity < l.batch.remainingQuantity
                                        ? { ...l, quantity: l.quantity + 1 }
                                        : l
                                    )
                                  )
                                }
                                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-slate-400">{line.batch.gstRate}%</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-emerald-400">
                            ₹{net.toFixed(2)}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              onClick={() => setCart((prev) => prev.filter((l) => l.batch.id !== line.batch.id))}
                              className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right: Customer, Payment Mode, Totals */}
        <div className="xl:col-span-4 space-y-4">
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">Customer &amp; Settlement</h3>
              <button
                type="button"
                onClick={() => setShowQuickCust(!showQuickCust)}
                className="text-xs text-emerald-400 hover:underline flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Quick Add
              </button>
            </div>

            {showQuickCust && (
              <form onSubmit={handleQuickAddCustomer} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <input
                  required
                  placeholder="Customer Name"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <input
                  required
                  placeholder="Mobile Number"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <button type="submit" className="w-full py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs">
                  Save Customer
                </button>
              </form>
            )}

            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white outline-none focus:border-emerald-500"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone}) {c.creditBalance > 0 ? `[Due ₹${c.creditBalance}]` : ''}
                </option>
              ))}
            </select>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-2">Payment Mode</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { mode: 'CASH' as PaymentMode, icon: Banknote, label: 'Cash' },
                  { mode: 'UPI' as PaymentMode, icon: Smartphone, label: 'UPI' },
                  { mode: 'CARD' as PaymentMode, icon: CreditCard, label: 'Card' },
                  { mode: 'CREDIT' as PaymentMode, icon: History, label: 'Credit' },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.mode}
                      type="button"
                      onClick={() => setPaymentMode(m.mode)}
                      className={`py-2.5 px-1 rounded-xl border text-[11px] font-semibold flex flex-col items-center gap-1 transition ${
                        paymentMode === m.mode
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                          : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Gross Total</span>
                <span className="font-mono">{formatINR(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>Discount Saved</span>
                <span className="font-mono">-{formatINR(totals.discount)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>CGST + SGST (Included)</span>
                <span className="font-mono">
                  {formatINR(totals.gst / 2)} + {formatINR(totals.gst / 2)}
                </span>
              </div>
              <div className="flex justify-between text-lg font-extrabold text-white pt-2 border-t border-slate-800">
                <span>Payable</span>
                <span className="font-mono text-emerald-400">{formatINR(totals.grand)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Amount Collected Now (₹)</label>
              <input
                type="number"
                step="0.01"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-white text-sm focus:border-emerald-500 outline-none"
              />
              {totals.grand - Number(amountPaid || 0) > 0.01 && (
                <p className="text-[11px] text-amber-400 mt-1">
                  Due to customer credit ledger: {formatINR(totals.grand - Number(amountPaid || 0))}
                </p>
              )}
            </div>

            <button
              onClick={handleCheckout}
              disabled={cart.length === 0 || processing}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              {processing ? 'Generating GST Invoice...' : 'Complete Sale & Print 80mm Receipt'}
            </button>
          </div>

          {/* Recent Bills for Reprint */}
          <div className="glass-panel rounded-2xl p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              Recent Bills (Click to Print)
            </h4>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {salesHistory.slice(0, 6).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setReceiptSale(s)}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800/80 text-left transition"
                >
                  <div>
                    <div className="text-xs font-mono font-bold text-white">{s.invoiceNumber}</div>
                    <div className="text-[10px] text-slate-400">{s.customerName} · {s.paymentMode}</div>
                  </div>
                  <div className="text-xs font-mono font-bold text-emerald-400">{formatINR(s.grandTotal)}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ThermalReceiptModal sale={receiptSale} storeInfo={storeInfo} onClose={() => setReceiptSale(null)} />
    </div>
  );
};
