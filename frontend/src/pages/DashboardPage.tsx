import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  IndianRupee,
  Package,
  AlertTriangle,
  Clock,
  Users,
  Truck,
  ArrowUpRight,
  ScanBarcode,
  Printer,
  ShoppingCart,
} from 'lucide-react';
import { apiRequest, formatINR } from '../api/client';
import { DashboardSummary } from '../types/pos';
import { SupermarketAisle3D } from '../components/three/SupermarketAisle3D';
import { DualBarcodeDigitalTwin3D, TwinPhase } from '../components/three/DualBarcodeDigitalTwin3D';

interface DashboardPageProps {
  onNavigate: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [twinPhase, setTwinPhase] = useState<TwinPhase>('SCAN_MFG');
  const [selectedAisle, setSelectedAisle] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<DashboardSummary>('/dashboard').then(setData).catch(console.error);
  }, []);

  if (!data) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-900/70 border border-slate-800" />
        ))}
      </div>
    );
  }

  const maxRev = Math.max(1, ...data.salesTrend.map((d) => Number(d.revenue)));

  const kpis = [
    {
      label: "Today's Revenue",
      value: formatINR(data.todayRevenue),
      sub: `${data.todayInvoices} GST invoices today`,
      icon: IndianRupee,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
      action: () => onNavigate('pos'),
    },
    {
      label: 'Live Inventory Stock',
      value: `${data.totalUnitsInStock} units`,
      sub: `${data.totalProducts} SKUs · ${data.lowStockCount} low-stock`,
      icon: Package,
      accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
      action: () => onNavigate('inventory'),
    },
    {
      label: 'Expiry Watchlist',
      value: `${data.nearExpiryCount + data.expiredCount} batches`,
      sub: `${data.expiredCount} expired · ${data.nearExpiryCount} near-expiry`,
      icon: Clock,
      accent:
        data.expiredCount > 0
          ? 'text-rose-400 bg-rose-500/10 border-rose-500/30'
          : 'text-amber-400 bg-amber-500/10 border-amber-500/30',
      action: () => onNavigate('inventory'),
    },
    {
      label: 'Dues & Payables',
      value: formatINR(data.totalCustomerDues),
      sub: `Supplier Payables: ${formatINR(data.totalSupplierPayables)}`,
      icon: Users,
      accent: 'text-violet-400 bg-violet-500/10 border-violet-500/30',
      action: () => onNavigate('parties'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Action Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">Store Command Center</h2>
          <p className="text-sm text-slate-400">
            Live 3D supermarket aisle telemetry, dual-barcode workflow &amp; billing pulse.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => onNavigate('stock-in')}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-semibold text-cyan-300 flex items-center gap-2 transition"
          >
            <ScanBarcode className="w-4 h-4" />
            Stock-In &amp; Label Print
          </button>
          <button
            onClick={() => onNavigate('pos')}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-sm font-bold flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition"
          >
            <ShoppingCart className="w-4 h-4" />
            Open Fast POS Counter
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.button
              key={kpi.label}
              onClick={kpi.action}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="glass-panel glass-panel-hover rounded-2xl p-5 text-left group"
            >
              <div className="flex items-start justify-between">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${kpi.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition" />
              </div>
              <div className="mt-4 text-2xl font-extrabold text-white tracking-tight">{kpi.value}</div>
              <div className="text-xs font-semibold text-slate-300 mt-0.5">{kpi.label}</div>
              <div className="text-[11px] text-slate-400 mt-1">{kpi.sub}</div>
            </motion.button>
          );
        })}
      </div>

      {/* 3D Interactive Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* 3D Supermarket Floor Aisles */}
        <div className="xl:col-span-7 glass-panel rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-bold text-white text-base">3D Supermarket Aisle Health Map</h3>
              <p className="text-xs text-slate-400">
                Click any 3D rack to inspect category stock · Green: Healthy · Amber: Low Stock · Red: Expiry Alert
              </p>
            </div>
            {selectedAisle && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 font-medium">
                Focused: {selectedAisle}
              </span>
            )}
          </div>
          <SupermarketAisle3D aisles={data.aisleHealth} onSelectAisle={(cat) => setSelectedAisle(cat)} />
        </div>

        {/* Interactive Dual-Barcode Digital Twin */}
        <div className="xl:col-span-5 glass-panel rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-bold text-white text-base">3D Dual-Barcode Digital Twin</h3>
                <p className="text-xs text-slate-400">Interactive workflow simulation</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mb-3">
              {[
                { id: 'SCAN_MFG' as TwinPhase, label: '1. Mfg Scan', icon: ScanBarcode },
                { id: 'PRINT_LABEL' as TwinPhase, label: '2. Store Label', icon: Printer },
                { id: 'POS_CHECKOUT' as TwinPhase, label: '3. POS Scan', icon: ShoppingCart },
              ].map((step) => {
                const SIcon = step.icon;
                return (
                  <button
                    key={step.id}
                    onClick={() => setTwinPhase(step.id)}
                    className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition ${
                      twinPhase === step.id
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                        : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <SIcon className="w-3.5 h-3.5" />
                    {step.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="h-[250px]">
            <DualBarcodeDigitalTwin3D phase={twinPhase} />
          </div>
        </div>
      </div>

      {/* 7-Day Sales Trend + Recent Invoices */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-white text-base">7-Day Sales Velocity</h3>
              <p className="text-xs text-slate-400">Total Revenue: {formatINR(data.totalRevenue)} across {data.totalInvoices} bills</p>
            </div>
          </div>
          <div className="h-44 flex items-end gap-2.5 pt-4">
            {data.salesTrend.map((day) => {
              const pct = Math.max(8, Math.round((Number(day.revenue) / maxRev) * 100));
              return (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 group">
                  <div className="text-[10px] font-mono text-emerald-300 opacity-0 group-hover:opacity-100 transition">
                    ₹{Number(day.revenue).toFixed(0)}
                  </div>
                  <div className="w-full bg-slate-900/80 rounded-t-xl h-32 flex items-end overflow-hidden border border-slate-800/80">
                    <div
                      className="w-full bg-gradient-to-t from-emerald-600 to-cyan-400 rounded-t-lg transition-all duration-500"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">{day.date.slice(5)}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-6 glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-white text-base">Recent GST Invoices</h3>
            <button onClick={() => onNavigate('pos')} className="text-xs text-emerald-400 hover:underline">
              New Bill →
            </button>
          </div>
          <div className="space-y-2.5">
            {data.recentSales.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800/80"
              >
                <div>
                  <div className="text-xs font-mono font-bold text-white">{s.invoiceNumber}</div>
                  <div className="text-[11px] text-slate-400">
                    {s.customerName} · {s.items.length} items · {s.paymentMode}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-emerald-400">{formatINR(s.grandTotal)}</div>
                  {s.dueAmount > 0 && (
                    <div className="text-[10px] text-amber-400">Due {formatINR(s.dueAmount)}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alert Strip if Low Stock or Expired */}
      {(data.lowStockCount > 0 || data.expiredCount > 0) && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <span className="text-xs text-amber-200">
              <strong>Action Recommended:</strong> {data.lowStockCount} product(s) are at or below minimum stock
              threshold, and {data.expiredCount} batch(es) have expired.
            </span>
          </div>
          <button
            onClick={() => onNavigate('inventory')}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
          >
            Inspect Alerts
          </button>
        </div>
      )}
    </div>
  );
};
