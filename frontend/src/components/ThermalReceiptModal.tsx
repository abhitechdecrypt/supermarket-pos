import React from 'react';
import { Printer, X } from 'lucide-react';
import { Sale, StoreInfo } from '../types/pos';
import { formatINR } from '../api/client';

interface ThermalReceiptModalProps {
  sale: Sale | null;
  storeInfo: StoreInfo | null;
  onClose: () => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({ sale, storeInfo, onClose }) => {
  if (!sale) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-2xl max-w-md w-full p-5 border border-emerald-500/30">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 no-print">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Printer className="w-4 h-4 text-emerald-400" />
            80mm Thermal GST Receipt
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 80mm thermal receipt paper */}
        <div className="mt-4 max-h-[70vh] overflow-y-auto flex justify-center bg-slate-950/60 p-3 rounded-xl">
          <div className="print-area bg-white text-slate-900 w-[300px] p-4 font-mono text-[11px] leading-relaxed shadow-xl rounded">
            <div className="text-center border-b border-dashed border-slate-400 pb-2">
              <div className="font-bold text-sm uppercase">{storeInfo?.name || 'Abhitechdecrypt Supermarket'}</div>
              <div className="text-[10px]">{storeInfo?.address || 'Shop 12, Central Plaza, MG Road'}</div>
              <div className="text-[10px]">Ph: {storeInfo?.phone || '+91 98200 11223'}</div>
              <div className="text-[10px] font-bold">GSTIN: {storeInfo?.gstin || '27AABCU9603R1ZM'}</div>
              <div className="mt-1 font-bold text-xs tracking-wider">TAX INVOICE</div>
            </div>

            <div className="py-2 border-b border-dashed border-slate-400 text-[10px] space-y-0.5">
              <div className="flex justify-between">
                <span>INV: {sale.invoiceNumber}</span>
                <span>{sale.paymentMode}</span>
              </div>
              <div className="flex justify-between">
                <span>Date: {new Date(sale.saleDateTime).toLocaleDateString('en-IN')}</span>
                <span>{new Date(sale.saleDateTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div>Cust: {sale.customerName} {sale.customerPhone ? `(${sale.customerPhone})` : ''}</div>
              <div>Cashier: {sale.cashierName}</div>
            </div>

            <table className="w-full my-2 text-[10px]">
              <thead>
                <tr className="border-b border-slate-400 text-left">
                  <th className="py-1">Item</th>
                  <th className="py-1 text-right">Qty</th>
                  <th className="py-1 text-right">Rate</th>
                  <th className="py-1 text-right">Amt</th>
                </tr>
              </thead>
              <tbody>
                {sale.items.map((item) => (
                  <React.Fragment key={item.id}>
                    <tr>
                      <td className="pt-1 font-semibold" colSpan={4}>
                        {item.productName}
                      </td>
                    </tr>
                    <tr className="border-b border-dotted border-slate-300 text-slate-600">
                      <td className="pb-1 text-[9px]">
                        [{item.storeBarcode}] GST {item.gstRate}%
                      </td>
                      <td className="pb-1 text-right">{item.quantity}</td>
                      <td className="pb-1 text-right">
                        {item.unitPrice.toFixed(0)}
                        {item.discountPercent > 0 ? `(-${item.discountPercent}%)` : ''}
                      </td>
                      <td className="pb-1 text-right font-bold text-slate-900">{item.lineTotal.toFixed(2)}</td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>

            <div className="border-t border-dashed border-slate-400 pt-2 space-y-0.5 text-[10px]">
              <div className="flex justify-between">
                <span>Gross Subtotal:</span>
                <span>{formatINR(sale.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Discount Saved:</span>
                <span>-{formatINR(sale.discountTotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Taxable Value:</span>
                <span>{formatINR(sale.taxableAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>CGST + SGST (Incl.):</span>
                <span>{formatINR(sale.cgstTotal)} + {formatINR(sale.sgstTotal)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm border-t border-slate-400 pt-1 mt-1">
                <span>NET PAYABLE:</span>
                <span>{formatINR(sale.grandTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Paid ({sale.paymentMode}):</span>
                <span>{formatINR(sale.amountPaid)}</span>
              </div>
              {sale.dueAmount > 0 && (
                <div className="flex justify-between font-bold">
                  <span>Credit Balance Due:</span>
                  <span>{formatINR(sale.dueAmount)}</span>
                </div>
              )}
            </div>

            <div className="text-center border-t border-dashed border-slate-400 mt-3 pt-2 text-[9.5px]">
              <div className="font-bold">Thank you for shopping at Abhitechdecrypt Supermarket!</div>
              <div>Powered by Abhitechdecrypt Retail Systems</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
