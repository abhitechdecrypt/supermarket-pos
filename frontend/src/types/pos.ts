export type Role = 'ADMIN' | 'CASHIER';
export type PaymentMode = 'CASH' | 'UPI' | 'CARD' | 'CREDIT' | 'MIXED';

export interface AuthUser {
  token: string;
  id: number;
  username: string;
  fullName: string;
  role: Role;
  authProvider?: 'LOCAL' | 'GITHUB';
  avatarUrl?: string;
  githubLogin?: string;
}

export interface AuthProviders {
  githubConfigured: boolean;
  githubAuthUrl: string;
  callbackUrl: string;
}

export interface UserDto {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  active: boolean;
  authProvider?: string;
  avatarUrl?: string;
  githubLogin?: string;
  createdAt?: string;
}

export interface StoreInfo {
  name: string;
  tagline: string;
  gstin: string;
  address: string;
  phone: string;
}

export interface Category {
  id: number;
  name: string;
  description?: string;
  colorHex: string;
  aisleCode: string;
}

export interface Product {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  aisleCode: string;
  brand: string;
  unit: string;
  hsnCode?: string;
  gstRate: number;
  manufacturerBarcode: string;
  minStockThreshold: number;
  lastPurchasePrice: number;
  lastSellingPrice: number;
  lastDiscountPercent: number;
  lastMfgDate?: string;
  lastExpiryDate?: string;
  shelfLifeDays?: number;
  totalStock: number;
  lowStock: boolean;
  active: boolean;
}

export interface ManufacturerScanResponse {
  found: boolean;
  rawScanned: string;
  extractedBarcode: string;
  datesEmbeddedInBarcode: boolean;
  parsedMfgDate?: string;
  parsedExpiryDate?: string;
  parsedBatchNumber?: string;
  product?: Product;
}

export interface StockBatch {
  id: number;
  productId: number;
  productName: string;
  brand: string;
  categoryName: string;
  categoryColor: string;
  aisleCode: string;
  unit: string;
  gstRate: number;
  manufacturerBarcode: string;
  storeBarcode: string;
  batchNumber: string;
  mfgDate?: string;
  expiryDate?: string;
  stockInDate: string;
  purchasePrice: number;
  sellingPrice: number;
  discountPercent: number;
  netSellingPrice: number;
  initialQuantity: number;
  remainingQuantity: number;
  labelPrintedCount: number;
  supplierName?: string;
  purchaseNumber?: string;
  expiryStatus: 'HEALTHY' | 'NEAR_EXPIRY' | 'EXPIRED';
  daysToExpiry: number;
}

export interface StoreScanResponse {
  found: boolean;
  scannedCode: string;
  matchType?: 'STORE_LABEL' | 'MANUFACTURER_FALLBACK';
  batch?: StockBatch;
  warningMessage?: string;
}

export interface SaleItem {
  id: number;
  productId: number;
  stockBatchId: number;
  storeBarcode: string;
  productName: string;
  batchNumber: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  gstRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  lineTotal: number;
}

export interface Sale {
  id: number;
  invoiceNumber: string;
  customerId?: number;
  customerName: string;
  customerPhone?: string;
  cashierName: string;
  subtotal: number;
  discountTotal: number;
  taxableAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  gstTotal: number;
  grandTotal: number;
  paymentMode: PaymentMode;
  amountPaid: number;
  dueAmount: number;
  saleDateTime: string;
  notes?: string;
  items: SaleItem[];
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  gstin?: string;
  creditBalance: number;
  totalSpent: number;
  createdAt?: string;
}

export interface Supplier {
  id: number;
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  gstin?: string;
  address?: string;
  totalPayable: number;
  createdAt?: string;
}

export interface PurchaseOrder {
  id: number;
  purchaseNumber: string;
  supplier: Supplier;
  supplierInvoiceNo?: string;
  purchaseDate: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'DUE';
  notes?: string;
  receivedBy?: string;
}

export interface AisleHealth {
  category: string;
  aisleCode: string;
  colorHex: string;
  units: number;
  lowStockItems: number;
  expiryAlerts: number;
}

export interface DashboardSummary {
  todayRevenue: number;
  todayInvoices: number;
  totalRevenue: number;
  totalInvoices: number;
  totalProducts: number;
  totalUnitsInStock: number;
  lowStockCount: number;
  nearExpiryCount: number;
  expiredCount: number;
  totalCustomerDues: number;
  totalSupplierPayables: number;
  salesTrend: { date: string; revenue: number; invoices: number }[];
  aisleHealth: AisleHealth[];
  recentSales: Sale[];
}
