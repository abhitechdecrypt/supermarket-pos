import React, { useEffect, useState } from 'react';
import { Users, Truck, Plus, IndianRupee, CheckCircle2 } from 'lucide-react';
import { apiRequest, formatINR } from '../api/client';
import { Customer, PaymentMode, PurchaseOrder, Sale, Supplier } from '../types/pos';

export const PartiesPage: React.FC = () => {
  const [tab, setTab] = useState<'customers' | 'suppliers'>('customers');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<{ customer: Customer; purchases: Sale[] } | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<{ supplier: Supplier; purchases: PurchaseOrder[] } | null>(null);

  // Add Customer
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddr, setCustAddr] = useState('');

  // Add Supplier
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supGstin, setSupGstin] = useState('');

  // Settle Modal
  const [settleAmount, setSettleAmount] = useState('');
  const [settleMode, setSettleMode] = useState<PaymentMode>('CASH');

  const loadAll = () => {
    apiRequest<Customer[]>('/customers').then(setCustomers).catch(console.error);
    apiRequest<Supplier[]>('/suppliers').then(setSuppliers).catch(console.error);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const inspectCustomer = async (id: number) => {
    const res = await apiRequest<{ customer: Customer; purchases: Sale[] }>(`/customers/${id}/details`);
    setSelectedCustomer(res);
    setSettleAmount(String(res.customer.creditBalance || ''));
  };

  const inspectSupplier = async (id: number) => {
    const res = await apiRequest<{ supplier: Supplier; purchases: PurchaseOrder[] }>(`/suppliers/${id}/details`);
    setSelectedSupplier(res);
    setSettleAmount(String(res.supplier.totalPayable || ''));
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/customers', {
        method: 'POST',
        body: JSON.stringify({ name: custName, phone: custPhone, address: custAddr }),
      });
      setCustName('');
      setCustPhone('');
      setCustAddr('');
      loadAll();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/suppliers', {
        method: 'POST',
        body: JSON.stringify({ name: supName, contactPerson: supContact, phone: supPhone, gstin: supGstin }),
      });
      setSupName('');
      setSupContact('');
      setSupPhone('');
      setSupGstin('');
      loadAll();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleSettleCustomer = async () => {
    if (!selectedCustomer) return;
    try {
      await apiRequest(`/customers/${selectedCustomer.customer.id}/settle-due`, {
        method: 'POST',
        body: JSON.stringify({ amount: Number(settleAmount), paymentMode: settleMode }),
      });
      await inspectCustomer(selectedCustomer.customer.id);
      loadAll();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleSettleSupplier = async () => {
    if (!selectedSupplier) return;
    try {
      await apiRequest(`/suppliers/${selectedSupplier.supplier.id}/settle-payable`, {
        method: 'POST',
        body: JSON.stringify({ amount: Number(settleAmount), paymentMode: settleMode }),
      });
      await inspectSupplier(selectedSupplier.supplier.id);
      loadAll();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">Customers &amp; Suppliers Ledger</h2>
          <p className="text-sm text-slate-400">
            Track customer credit dues, purchase history, supplier invoices, and payable settlements.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTab('customers')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              tab === 'customers'
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <Users className="w-4 h-4" />
            Customers &amp; Dues
          </button>
          <button
            onClick={() => setTab('suppliers')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              tab === 'suppliers'
                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <Truck className="w-4 h-4" />
            Suppliers &amp; Payables
          </button>
        </div>
      </div>

      {tab === 'customers' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-4 space-y-4">
            <form onSubmit={handleCreateCustomer} className="glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                Register Customer
              </h3>
              <input
                required
                placeholder="Full Name"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                required
                placeholder="Mobile Number"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
              <input
                placeholder="Address (optional)"
                value={custAddr}
                onChange={(e) => setCustAddr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
                Save Customer
              </button>
            </form>
          </div>

          <div className="xl:col-span-8 space-y-4">
            <div className="glass-panel rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/60 text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-3 py-3">Phone</th>
                    <th className="px-3 py-3 text-right">Total Spent</th>
                    <th className="px-3 py-3 text-right">Credit Due</th>
                    <th className="px-4 py-3 text-right">Ledger</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-900/40">
                      <td className="px-4 py-3 font-semibold text-white">{c.name}</td>
                      <td className="px-3 py-3 font-mono text-slate-300">{c.phone}</td>
                      <td className="px-3 py-3 text-right font-mono">{formatINR(c.totalSpent)}</td>
                      <td className="px-3 py-3 text-right font-mono font-bold">
                        <span className={c.creditBalance > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                          {formatINR(c.creditBalance)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => inspectCustomer(c.id)}
                          className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-xs font-semibold transition"
                        >
                          History / Settle
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedCustomer && (
              <div className="glass-panel rounded-2xl p-5 space-y-4 border border-emerald-500/30">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-white">{selectedCustomer.customer.name} — Credit &amp; Purchase History</h4>
                    <p className="text-xs text-slate-400">
                      Current Credit Due:{' '}
                      <span className="font-mono font-bold text-amber-400">
                        {formatINR(selectedCustomer.customer.creditBalance)}
                      </span>
                    </p>
                  </div>
                  {selectedCustomer.customer.creditBalance > 0 && (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        value={settleAmount}
                        onChange={(e) => setSettleAmount(e.target.value)}
                        className="w-28 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                      />
                      <select
                        value={settleMode}
                        onChange={(e) => setSettleMode(e.target.value as PaymentMode)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                      >
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                      </select>
                      <button
                        onClick={handleSettleCustomer}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Collect Due
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {selectedCustomer.purchases.map((p) => (
                    <div key={p.id} className="flex justify-between text-xs p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                      <span className="font-mono text-white">{p.invoiceNumber} · {p.saleDateTime.slice(0, 10)}</span>
                      <span className="font-mono text-emerald-400">{formatINR(p.grandTotal)} (Due {formatINR(p.dueAmount)})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-4 space-y-4">
            <form onSubmit={handleCreateSupplier} className="glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-400" />
                Add Supplier
              </h3>
              <input
                required
                placeholder="Supplier Company Name"
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                placeholder="Contact Person"
                value={supContact}
                onChange={(e) => setSupContact(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                required
                placeholder="Phone"
                value={supPhone}
                onChange={(e) => setSupPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
              <input
                placeholder="GSTIN"
                value={supGstin}
                onChange={(e) => setSupGstin(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs">
                Save Supplier
              </button>
            </form>
          </div>

          <div className="xl:col-span-8 space-y-4">
            <div className="glass-panel rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/60 text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-3 py-3">Contact &amp; GSTIN</th>
                    <th className="px-3 py-3 text-right">Payable Balance</th>
                    <th className="px-4 py-3 text-right">Purchases</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {suppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-900/40">
                      <td className="px-4 py-3 font-semibold text-white">{s.name}</td>
                      <td className="px-3 py-3 text-slate-300">
                        <div>{s.contactPerson} · {s.phone}</div>
                        <div className="text-[10px] font-mono text-slate-500">{s.gstin}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold">
                        <span className={s.totalPayable > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                          {formatINR(s.totalPayable)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => inspectSupplier(s.id)}
                          className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-xs font-semibold transition"
                        >
                          Orders / Pay
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedSupplier && (
              <div className="glass-panel rounded-2xl p-5 space-y-4 border border-cyan-500/30">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-white">{selectedSupplier.supplier.name} — Purchase Orders</h4>
                    <p className="text-xs text-slate-400">
                      Total Payable:{' '}
                      <span className="font-mono font-bold text-rose-400">
                        {formatINR(selectedSupplier.supplier.totalPayable)}
                      </span>
                    </p>
                  </div>
                  {selectedSupplier.supplier.totalPayable > 0 && (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        value={settleAmount}
                        onChange={(e) => setSettleAmount(e.target.value)}
                        className="w-28 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                      />
                      <button
                        onClick={handleSettleSupplier}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        Pay Supplier
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {selectedSupplier.purchases.map((po) => (
                    <div key={po.id} className="flex justify-between text-xs p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                      <span className="font-mono text-white">
                        {po.purchaseNumber} ({po.supplierInvoiceNo || 'No Ref'}) · {po.purchaseDate}
                      </span>
                      <span className="font-mono text-cyan-300">
                        {formatINR(po.totalAmount)} · {po.paymentStatus}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
