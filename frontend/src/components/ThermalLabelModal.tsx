import React, { useState } from 'react';
import { Printer, X, CheckCircle2, Copy } from 'lucide-react';
import { StockBatch } from '../types/pos';
import { BarcodeSvg } from './BarcodeSvg';
import { apiRequest } from '../api/client';

interface ThermalLabelModalProps {
  batch: StockBatch | null;
  onClose: () => void;
  onPrinted?: (updated: StockBatch) => void;
}

export const ThermalLabelModal: React.FC<ThermalLabelModalProps> = ({ batch, onClose, onPrinted }) => {
  const [copies, setCopies] = useState<number>(Math.min(12, Math.max(1, batch?.remainingQuantity || 4)));
  const [printing, setPrinting] = useState(false);

  if (!batch) return null;

  const handlePrint = async () => {
    setPrinting(true);
    try {
      const updated = await apiRequest<StockBatch>(`/batches/${batch.id}/print-label`, {
        method: 'POST',
        body: JSON.stringify({ copies }),
      });
      onPrinted?.(updated);
      setTimeout(() => {
        window.print();
      }, 120);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-2xl max-w-2xl w-full p-6 border border-emerald-500/30">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 no-print">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Printer className="w-5 h-5 text-emerald-400" />
              Thermal Store Label Studio (50mm × 30mm)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Printed {batch.labelPrintedCount} times · Store Barcode:{' '}
              <span className="font-mono text-emerald-300">{batch.storeBarcode}</span>
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 my-4 no-print">
          <div className="flex items-center gap-3">
            <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <Copy className="w-3.5 h-3.5 text-emerald-400" />
              Label Copies:
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={copies}
              onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))}
              className="w-20 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-mono focus:border-emerald-500 outline-none"
            />
            <button
              onClick={() => setCopies(Math.max(1, batch.remainingQuantity))}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              Match Stock ({batch.remainingQuantity})
            </button>
          </div>
          <button
            onClick={handlePrint}
            disabled={printing}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition"
          >
            <Printer className="w-4 h-4" />
            {printing ? 'Logging Print...' : `Print / Reprint (${copies} Labels)`}
          </button>
        </div>

        {/* Printable Thermal Label Preview */}
        <div className="bg-slate-950/70 rounded-xl p-4 border border-slate-800 max-h-[380px] overflow-y-auto">
          <div className="print-area grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Array.from({ length: Math.min(copies, 12) }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white text-slate-900 rounded-lg p-3 border border-slate-300 shadow-sm flex flex-col justify-between"
                style={{ minHeight: '148px' }}
              >
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-1">
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                      Abhitechdecrypt Supermarket
                    </div>
                    <div className="text-xs font-bold leading-tight truncate">{batch.productName}</div>
                  </div>
                  <div className="text-right shrink-0">
                    {batch.discountPercent > 0 && (
                      <div className="text-[10px] line-through text-slate-400">₹{batch.sellingPrice.toFixed(2)}</div>
                    )}
                    <div className="text-sm font-extrabold text-slate-900">
                      ₹{batch.netSellingPrice.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="flex justify-center my-0.5">
                  <BarcodeSvg value={batch.storeBarcode} height={36} width={1.55} fontSize={11} />
                </div>

                <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-600 border-t border-slate-200 pt-1">
                  <span>IN: {batch.stockInDate}</span>
                  <span>{batch.discountPercent > 0 ? `DISC ${batch.discountPercent}%` : `BATCH ${batch.batchNumber}`}</span>
                  <span>{batch.expiryDate ? `EXP: ${batch.expiryDate}` : 'NO EXP'}</span>
                </div>
              </div>
            ))}
          </div>
          {copies > 12 && (
            <p className="text-center text-xs text-slate-400 mt-3 no-print">
              Showing 12 of {copies} queued labels in preview.
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-400 no-print">
          <span className="flex items-center gap-1.5 text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            Store label links directly to Batch #{batch.batchNumber} for exact checkout tracking.
          </span>
          <button onClick={onClose} className="text-slate-300 hover:text-white underline">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
