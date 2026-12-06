import React, { useEffect, useState } from 'react';
import { BarChart3, Download, Shield, Database, BookOpen, UserPlus, Power, CheckCircle2 } from 'lucide-react';
import { apiRequest, formatINR, getStoredToken } from '../api/client';
import { Product, Role, StockBatch, UserDto } from '../types/pos';

interface ReportsData {
  from: string;
  to: string;
  dailySales: { date: string; revenue: number; invoices: number }[];
  gstSummary: {
    totalTaxable: number;
    totalCgst: number;
    totalSgst: number;
    totalGst: number;
    slabs: { gstRate: number; taxable: number; cgst: number; sgst: number; total: number }[];
  };
  profitSummary: {
    grossRevenue: number;
    totalDiscount: number;
    totalCogs: number;
    netProfit: number;
    marginPercent: number;
    invoiceCount: number;
  };
  itemWiseSales: {
    productId: number;
    productName: string;
    manufacturerBarcode: string;
    qtySold: number;
    revenue: number;
    cost: number;
    profit: number;
  }[];
  stockSummary: {
    inventoryCostValue: number;
    inventoryRetailValue: number;
    products: Product[];
  };
  expiryReport: StockBatch[];
}

interface ReportsAndAdminPageProps {
  role: Role;
  initialSection?: 'reports' | 'security' | 'training';
}

export const ReportsAndAdminPage: React.FC<ReportsAndAdminPageProps> = ({ role, initialSection = 'reports' }) => {
  const [section, setSection] = useState<'reports' | 'security' | 'training'>(
    role === 'ADMIN' ? initialSection : 'training'
  );
  const [reports, setReports] = useState<ReportsData | null>(null);
  const [users, setUsers] = useState<UserDto[]>([]);
  const [newUser, setNewUser] = useState({ username: '', fullName: '', password: '', role: 'CASHIER' as Role });

  useEffect(() => {
    setSection(role === 'ADMIN' ? initialSection : 'training');
  }, [initialSection, role]);

  useEffect(() => {
    if (role === 'ADMIN') {
      apiRequest<ReportsData>('/reports/full').then(setReports).catch(console.error);
      apiRequest<UserDto[]>('/users').then(setUsers).catch(console.error);
    }
  }, [role]);

  const handleDownloadBackup = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch('/api/backup/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `abhitechdecrypt-pos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleExportItemCsv = () => {
    if (!reports) return;
    const rows = [
      ['Product', 'Mfg Barcode', 'Qty Sold', 'Revenue', 'COGS', 'Net Profit'],
      ...reports.itemWiseSales.map((i) => [
        `"${i.productName}"`,
        i.manufacturerBarcode,
        i.qtySold,
        i.revenue,
        i.cost,
        i.profit,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `abhitechdecrypt-sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/users', { method: 'POST', body: JSON.stringify(newUser) });
      setNewUser({ username: '', fullName: '', password: '', role: 'CASHIER' });
      const updated = await apiRequest<UserDto[]>('/users');
      setUsers(updated);
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const toggleUser = async (id: number) => {
    await apiRequest(`/users/${id}/toggle`, { method: 'PATCH' });
    const updated = await apiRequest<UserDto[]>('/users');
    setUsers(updated);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            Reports, Security &amp; Deployment Hub
          </h2>
          <p className="text-sm text-slate-400">
            Modules 8, 9 &amp; 10: GST &amp; Profit Analytics, User Roles &amp; Backups, and Hardware Setup SOP.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {role === 'ADMIN' && (
            <>
              <button
                onClick={() => setSection('reports')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                  section === 'reports'
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                Reports (GST / Profit / Stock)
              </button>
              <button
                onClick={() => setSection('security')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                  section === 'security'
                    ? 'bg-violet-500/15 border-violet-500/50 text-violet-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                <Shield className="w-4 h-4" />
                Users &amp; Data Backup
              </button>
            </>
          )}
          <button
            onClick={() => setSection('training')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
              section === 'training'
                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Hardware &amp; Staff Training
          </button>
        </div>
      </div>

      {/* MODULE 8: REPORTS */}
      {section === 'reports' && reports && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="glass-panel rounded-2xl p-5">
              <div className="text-xs text-slate-400">Gross Sales (30d)</div>
              <div className="text-2xl font-extrabold text-white mt-1">{formatINR(reports.profitSummary.grossRevenue)}</div>
              <div className="text-[11px] text-slate-400 mt-1">{reports.profitSummary.invoiceCount} GST invoices</div>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <div className="text-xs text-slate-400">Net Profit &amp; Margin</div>
              <div className="text-2xl font-extrabold text-emerald-400 mt-1">{formatINR(reports.profitSummary.netProfit)}</div>
              <div className="text-[11px] text-emerald-300 mt-1">{reports.profitSummary.marginPercent}% Gross Margin</div>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <div className="text-xs text-slate-400">Total GST Collected (CGST + SGST)</div>
              <div className="text-2xl font-extrabold text-cyan-400 mt-1">{formatINR(reports.gstSummary.totalGst)}</div>
              <div className="text-[11px] text-slate-400 mt-1">
                CGST {formatINR(reports.gstSummary.totalCgst)} · SGST {formatINR(reports.gstSummary.totalSgst)}
              </div>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <div className="text-xs text-slate-400">Stock Valuation (Cost / Retail)</div>
              <div className="text-lg font-extrabold text-white mt-1">
                {formatINR(reports.stockSummary.inventoryCostValue)}
              </div>
              <div className="text-[11px] text-amber-300 mt-1">
                Retail Value: {formatINR(reports.stockSummary.inventoryRetailValue)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* GST Rate Slabs */}
            <div className="glass-panel rounded-2xl p-5">
              <h3 className="font-bold text-white text-sm mb-3">GST Slab Report (CGST / SGST)</h3>
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2">GST %</th>
                    <th className="py-2 text-right">Taxable</th>
                    <th className="py-2 text-right">CGST</th>
                    <th className="py-2 text-right">SGST</th>
                    <th className="py-2 text-right">Gross</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono">
                  {reports.gstSummary.slabs.map((s) => (
                    <tr key={s.gstRate}>
                      <td className="py-2.5 font-bold text-cyan-300">{s.gstRate}%</td>
                      <td className="py-2.5 text-right">{formatINR(s.taxable)}</td>
                      <td className="py-2.5 text-right">{formatINR(s.cgst)}</td>
                      <td className="py-2.5 text-right">{formatINR(s.sgst)}</td>
                      <td className="py-2.5 text-right text-white">{formatINR(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Expiry Report */}
            <div className="glass-panel rounded-2xl p-5">
              <h3 className="font-bold text-white text-sm mb-3">Expiry &amp; Near-Expiry Batch Report</h3>
              {reports.expiryReport.length === 0 ? (
                <p className="text-xs text-emerald-400">All active batches are healthy!</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {reports.expiryReport.map((b) => (
                    <div key={b.id} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between text-xs">
                      <div>
                        <div className="font-semibold text-white">{b.productName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {b.storeBarcode} · Qty {b.remainingQuantity}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-1 rounded-lg h-fit font-mono text-[11px] font-bold ${
                          b.expiryStatus === 'EXPIRED' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {b.expiryDate} ({b.expiryStatus})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Item-wise Sales & Profit */}
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-white text-sm">Item-Wise Sales &amp; Profit Report</h3>
              <button
                onClick={handleExportItemCsv}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2">Product</th>
                    <th className="py-2">Mfg Barcode</th>
                    <th className="py-2 text-center">Qty Sold</th>
                    <th className="py-2 text-right">Revenue</th>
                    <th className="py-2 text-right">COGS</th>
                    <th className="py-2 text-right">Net Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {reports.itemWiseSales.map((item) => (
                    <tr key={item.productId}>
                      <td className="py-2.5 font-semibold text-white">{item.productName}</td>
                      <td className="py-2.5 font-mono text-slate-400">{item.manufacturerBarcode}</td>
                      <td className="py-2.5 text-center font-mono">{item.qtySold}</td>
                      <td className="py-2.5 text-right font-mono">{formatINR(item.revenue)}</td>
                      <td className="py-2.5 text-right font-mono text-slate-400">{formatINR(item.cost)}</td>
                      <td className="py-2.5 text-right font-mono font-bold text-emerald-400">{formatINR(item.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODULE 9: USERS & DATA BACKUP */}
      {section === 'security' && role === 'ADMIN' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-4 space-y-4">
            <form onSubmit={handleCreateUser} className="glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-400" />
                Create Staff Account
              </h3>
              <input
                required
                placeholder="Full Name"
                value={newUser.fullName}
                onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                required
                placeholder="Username"
                value={newUser.username}
                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
              <input
                required
                type="password"
                placeholder="Password"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value as Role })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              >
                <option value="CASHIER">CASHIER (POS, Labels, Customers)</option>
                <option value="ADMIN">ADMIN (Full Access + Reports + Backup)</option>
              </select>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
                Add User
              </button>
            </form>

            <div className="glass-panel rounded-2xl p-5 space-y-3 border border-violet-500/30">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Database className="w-4 h-4 text-violet-400" />
                Database Backup Snapshot
              </h3>
              <p className="text-xs text-slate-400">
                Download a complete JSON snapshot of products, batches, dual barcodes, sales invoices, customers, and
                suppliers.
              </p>
              <button
                onClick={handleDownloadBackup}
                className="w-full py-2.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download Full Store Backup (.json)
              </button>
            </div>
          </div>

          <div className="xl:col-span-8 glass-panel rounded-2xl p-5">
            <h3 className="font-bold text-white text-sm mb-3">Registered Users &amp; Roles</h3>
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2">Name</th>
                  <th className="py-2">Username</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 font-semibold text-white">
                      <div className="flex items-center gap-2">
                        {u.avatarUrl && (
                          <img src={u.avatarUrl} alt={u.fullName} className="w-6 h-6 rounded-full object-cover" />
                        )}
                        <div>
                          <div>{u.fullName}</div>
                          {u.authProvider === 'GITHUB' && (
                            <span className="text-[10px] font-mono text-cyan-400">GitHub @{u.githubLogin}</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 font-mono text-slate-300">{u.username}</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                          u.role === 'ADMIN' ? 'bg-violet-500/20 text-violet-300' : 'bg-cyan-500/20 text-cyan-300'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3">{u.active ? 'Active' : 'Disabled'}</td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => toggleUser(u.id)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] inline-flex items-center gap-1"
                      >
                        <Power className="w-3 h-3" />
                        {u.active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODULE 10: TRAINING & HARDWARE DEPLOYMENT GUIDE */}
      {section === 'training' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass-panel rounded-2xl p-6 space-y-3">
            <h3 className="font-bold text-white text-base">Recommended Supermarket Hardware Setup</h3>
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="font-bold text-emerald-400">1. 1D/2D USB Barcode Scanner (₹2,500 – ₹5,000)</div>
                <p className="mt-1 text-slate-400">
                  Configure in USB HID Keyboard Wedge mode with Suffix = <span className="font-mono">Enter (CR)</span>.
                  Focus the Stock-In or POS scanner box (<kbd className="px-1 bg-slate-800 rounded">F2</kbd>) and scan directly.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="font-bold text-cyan-400">2. Thermal Barcode Label Printer (₹9,000 – ₹15,000)</div>
                <p className="mt-1 text-slate-400">
                  Set paper size to 50mm × 30mm (2-up or 1-up) in Windows Printer Preferences. Use the Label Studio print
                  dialog with margins set to None.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="font-bold text-amber-400">3. 80mm Thermal Receipt Printer (₹5,000 – ₹8,000)</div>
                <p className="mt-1 text-slate-400">
                  Use the 80mm Thermal GST Receipt print view after checkout; enable silent/kiosk printing in Chrome for
                  1-click receipt output.
                </p>
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-6 space-y-3">
            <h3 className="font-bold text-white text-base">Staff Dual-Barcode SOP Checklist</h3>
            <ul className="space-y-2.5 text-xs text-slate-300">
              {[
                'Receiving Goods (Stock-In): Scan manufacturer barcode on carton/unit. GS1-128 barcodes auto-populate Mfg & Expiry dates; otherwise enter once and the system remembers them.',
                'Price & Label: Confirm Selling Price, Discount %, and Stock-In Date. Click Save & Print Store Label to generate unique ADM barcode stickers and paste on products.',
                'Customer Checkout (POS): Scan the store label at the counter. The item rings up with exact batch price, discount, and CGST/SGST.',
                'End-of-Day Routine: Review Near-Expiry & Low-Stock alerts, settle any customer credit dues, and export a daily JSON backup from Users & Backup.',
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
