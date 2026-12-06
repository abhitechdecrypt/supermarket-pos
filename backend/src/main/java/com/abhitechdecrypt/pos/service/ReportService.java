package com.abhitechdecrypt.pos.service;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.model.*;
import com.abhitechdecrypt.pos.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class ReportService {

    private final SaleRepository saleRepository;
    private final StockBatchRepository stockBatchRepository;
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final CustomerRepository customerRepository;
    private final SupplierRepository supplierRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final LedgerPaymentRepository ledgerPaymentRepository;
    private final UserRepository userRepository;
    private final InventoryService inventoryService;

    @Value("${app.store.near-expiry-days:30}")
    private int nearExpiryDays;

    public ReportService(SaleRepository saleRepository,
                         StockBatchRepository stockBatchRepository,
                         ProductRepository productRepository,
                         CategoryRepository categoryRepository,
                         CustomerRepository customerRepository,
                         SupplierRepository supplierRepository,
                         PurchaseOrderRepository purchaseOrderRepository,
                         LedgerPaymentRepository ledgerPaymentRepository,
                         UserRepository userRepository,
                         InventoryService inventoryService) {
        this.saleRepository = saleRepository;
        this.stockBatchRepository = stockBatchRepository;
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.customerRepository = customerRepository;
        this.supplierRepository = supplierRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.ledgerPaymentRepository = ledgerPaymentRepository;
        this.userRepository = userRepository;
        this.inventoryService = inventoryService;
    }

    public Map<String, Object> getDashboardSummary() {
        LocalDate today = LocalDate.now();
        LocalDateTime startOfDay = today.atStartOfDay();
        LocalDateTime endOfDay = today.plusDays(1).atStartOfDay().minusNanos(1);

        List<Sale> allSales = saleRepository.findAllByOrderBySaleDateTimeDesc();
        List<Sale> todaySales = saleRepository.findBySaleDateTimeBetweenOrderBySaleDateTimeDesc(startOfDay, endOfDay);

        BigDecimal todayRevenue = todaySales.stream().map(Sale::getGrandTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalRevenue = allSales.stream().map(Sale::getGrandTotal).reduce(BigDecimal.ZERO, BigDecimal::add);

        List<ProductDto> products = inventoryService.listProducts();
        long lowStockCount = products.stream().filter(ProductDto::lowStock).count();

        List<StockBatchDto> batches = inventoryService.listBatches();
        long nearExpiryCount = batches.stream()
                .filter(b -> b.remainingQuantity() > 0 && "NEAR_EXPIRY".equals(b.expiryStatus()))
                .count();
        long expiredCount = batches.stream()
                .filter(b -> b.remainingQuantity() > 0 && "EXPIRED".equals(b.expiryStatus()))
                .count();
        int totalUnitsInStock = batches.stream()
                .mapToInt(StockBatchDto::remainingQuantity)
                .sum();

        BigDecimal totalCustomerDues = customerRepository.findAll().stream()
                .map(Customer::getCreditBalance).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalSupplierPayables = supplierRepository.findAll().stream()
                .map(Supplier::getTotalPayable).reduce(BigDecimal.ZERO, BigDecimal::add);

        // 7-day sales chart data
        List<Map<String, Object>> last7Days = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            LocalDateTime ds = d.atStartOfDay();
            LocalDateTime de = d.plusDays(1).atStartOfDay().minusNanos(1);
            List<Sale> daySales = allSales.stream()
                    .filter(s -> !s.getSaleDateTime().isBefore(ds) && !s.getSaleDateTime().isAfter(de))
                    .toList();
            BigDecimal rev = daySales.stream().map(Sale::getGrandTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
            last7Days.add(Map.of(
                    "date", d.toString(),
                    "revenue", rev,
                    "invoices", daySales.size()
            ));
        }

        // Aisle/Category stock health for 3D Supermarket Aisle visualizer
        Map<String, Map<String, Object>> aisleHealth = new LinkedHashMap<>();
        for (Category c : categoryRepository.findAll()) {
            aisleHealth.put(c.getName(), new LinkedHashMap<>(Map.of(
                    "category", c.getName(),
                    "aisleCode", c.getAisleCode(),
                    "colorHex", c.getColorHex(),
                    "units", 0,
                    "lowStockItems", 0,
                    "expiryAlerts", 0
            )));
        }
        for (ProductDto p : products) {
            Map<String, Object> slot = aisleHealth.get(p.categoryName());
            if (slot != null) {
                slot.put("units", (int) slot.get("units") + p.totalStock());
                if (p.lowStock()) {
                    slot.put("lowStockItems", (int) slot.get("lowStockItems") + 1);
                }
            }
        }
        for (StockBatchDto b : batches) {
            if (b.remainingQuantity() > 0 && !"HEALTHY".equals(b.expiryStatus())) {
                Map<String, Object> slot = aisleHealth.get(b.categoryName());
                if (slot != null) {
                    slot.put("expiryAlerts", (int) slot.get("expiryAlerts") + 1);
                }
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("todayRevenue", todayRevenue);
        result.put("todayInvoices", todaySales.size());
        result.put("totalRevenue", totalRevenue);
        result.put("totalInvoices", allSales.size());
        result.put("totalProducts", products.size());
        result.put("totalUnitsInStock", totalUnitsInStock);
        result.put("lowStockCount", lowStockCount);
        result.put("nearExpiryCount", nearExpiryCount);
        result.put("expiredCount", expiredCount);
        result.put("totalCustomerDues", totalCustomerDues);
        result.put("totalSupplierPayables", totalSupplierPayables);
        result.put("salesTrend", last7Days);
        result.put("aisleHealth", new ArrayList<>(aisleHealth.values()));
        result.put("recentSales", allSales.stream().limit(5).map(PosMapper::toSaleDto).toList());
        return result;
    }

    public Map<String, Object> getFullReports(LocalDate from, LocalDate to) {
        LocalDate start = from != null ? from : LocalDate.now().minusDays(30);
        LocalDate end = to != null ? to : LocalDate.now();
        LocalDateTime startDt = start.atStartOfDay();
        LocalDateTime endDt = end.plusDays(1).atStartOfDay().minusNanos(1);

        List<Sale> sales = saleRepository.findBySaleDateTimeBetweenOrderBySaleDateTimeDesc(startDt, endDt);

        // 1. Daily Sales Report
        Map<String, BigDecimal> dailyRev = new TreeMap<>();
        Map<String, Integer> dailyCount = new TreeMap<>();
        for (Sale s : sales) {
            String d = s.getSaleDateTime().toLocalDate().toString();
            dailyRev.merge(d, s.getGrandTotal(), BigDecimal::add);
            dailyCount.merge(d, 1, Integer::sum);
        }
        List<Map<String, Object>> dailySales = dailyRev.keySet().stream()
                .map(d -> Map.<String, Object>of("date", d, "revenue", dailyRev.get(d), "invoices", dailyCount.get(d)))
                .toList();

        // 2. GST Report (Rate-wise breakup)
        Map<BigDecimal, Map<String, BigDecimal>> gstByRate = new TreeMap<>();
        BigDecimal totalTaxable = BigDecimal.ZERO;
        BigDecimal totalCgst = BigDecimal.ZERO;
        BigDecimal totalSgst = BigDecimal.ZERO;
        BigDecimal totalGst = BigDecimal.ZERO;

        // 3. Profit Report & 4. Item-wise Sales Report
        BigDecimal totalGrossSales = BigDecimal.ZERO;
        BigDecimal totalCogs = BigDecimal.ZERO;
        BigDecimal totalDiscount = BigDecimal.ZERO;
        Map<Long, Map<String, Object>> itemSalesMap = new LinkedHashMap<>();

        for (Sale s : sales) {
            totalGrossSales = totalGrossSales.add(s.getGrandTotal());
            totalDiscount = totalDiscount.add(s.getDiscountTotal());
            totalTaxable = totalTaxable.add(s.getTaxableAmount());
            totalCgst = totalCgst.add(s.getCgstTotal());
            totalSgst = totalSgst.add(s.getSgstTotal());
            totalGst = totalGst.add(s.getGstTotal());

            for (SaleItem item : s.getItems()) {
                BigDecimal rate = item.getGstRate().setScale(2, RoundingMode.HALF_UP);
                gstByRate.computeIfAbsent(rate, r -> new LinkedHashMap<>(Map.of(
                        "taxable", BigDecimal.ZERO,
                        "cgst", BigDecimal.ZERO,
                        "sgst", BigDecimal.ZERO,
                        "total", BigDecimal.ZERO
                )));
                Map<String, BigDecimal> bucket = gstByRate.get(rate);
                bucket.put("taxable", bucket.get("taxable").add(item.getTaxableAmount()));
                bucket.put("cgst", bucket.get("cgst").add(item.getCgstAmount()));
                bucket.put("sgst", bucket.get("sgst").add(item.getSgstAmount()));
                bucket.put("total", bucket.get("total").add(item.getLineTotal()));

                BigDecimal itemCost = item.getPurchasePriceSnapshot().multiply(BigDecimal.valueOf(item.getQuantity()));
                totalCogs = totalCogs.add(itemCost);

                Long pid = item.getProduct().getId();
                Map<String, Object> im = itemSalesMap.computeIfAbsent(pid, k -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("productId", pid);
                    m.put("productName", item.getProductNameSnapshot());
                    m.put("manufacturerBarcode", item.getProduct().getManufacturerBarcode());
                    m.put("qtySold", 0);
                    m.put("revenue", BigDecimal.ZERO);
                    m.put("cost", BigDecimal.ZERO);
                    m.put("profit", BigDecimal.ZERO);
                    return m;
                });
                int qty = (int) im.get("qtySold") + item.getQuantity();
                BigDecimal rev = ((BigDecimal) im.get("revenue")).add(item.getLineTotal());
                BigDecimal cost = ((BigDecimal) im.get("cost")).add(itemCost);
                im.put("qtySold", qty);
                im.put("revenue", rev);
                im.put("cost", cost);
                im.put("profit", rev.subtract(cost));
            }
        }

        List<Map<String, Object>> gstSlabs = gstByRate.entrySet().stream()
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("gstRate", e.getKey());
                    m.putAll(e.getValue());
                    return m;
                }).toList();

        BigDecimal netProfit = totalGrossSales.subtract(totalCogs);
        BigDecimal marginPct = totalGrossSales.compareTo(BigDecimal.ZERO) > 0
                ? netProfit.multiply(BigDecimal.valueOf(100)).divide(totalGrossSales, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        // 5. Stock & Expiry Reports
        List<ProductDto> stockReport = inventoryService.listProducts();
        List<StockBatchDto> allBatches = inventoryService.listBatches();
        List<StockBatchDto> expiryReport = allBatches.stream()
                .filter(b -> b.remainingQuantity() > 0 && !"HEALTHY".equals(b.expiryStatus()))
                .toList();

        BigDecimal inventoryCostValue = allBatches.stream()
                .map(b -> b.purchasePrice().multiply(BigDecimal.valueOf(b.remainingQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal inventoryRetailValue = allBatches.stream()
                .map(b -> b.netSellingPrice().multiply(BigDecimal.valueOf(b.remainingQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> reports = new LinkedHashMap<>();
        reports.put("from", start.toString());
        reports.put("to", end.toString());
        reports.put("dailySales", dailySales);
        reports.put("gstSummary", Map.of(
                "totalTaxable", totalTaxable,
                "totalCgst", totalCgst,
                "totalSgst", totalSgst,
                "totalGst", totalGst,
                "slabs", gstSlabs
        ));
        reports.put("profitSummary", Map.of(
                "grossRevenue", totalGrossSales,
                "totalDiscount", totalDiscount,
                "totalCogs", totalCogs,
                "netProfit", netProfit,
                "marginPercent", marginPct,
                "invoiceCount", sales.size()
        ));
        reports.put("itemWiseSales", new ArrayList<>(itemSalesMap.values()));
        reports.put("stockSummary", Map.of(
                "inventoryCostValue", inventoryCostValue,
                "inventoryRetailValue", inventoryRetailValue,
                "products", stockReport
        ));
        reports.put("expiryReport", expiryReport);
        return reports;
    }

    public Map<String, Object> exportFullBackupSnapshot() {
        Map<String, Object> backup = new LinkedHashMap<>();
        backup.put("exportedAt", LocalDateTime.now().toString());
        backup.put("application", "Abhitechdecrypt Supermarket POS v1.0");
        backup.put("categories", categoryRepository.findAll());
        backup.put("products", inventoryService.listProducts());
        backup.put("suppliers", supplierRepository.findAll());
        backup.put("purchaseOrders", purchaseOrderRepository.findAllByOrderByPurchaseDateDescIdDesc());
        backup.put("stockBatches", inventoryService.listBatches());
        backup.put("customers", customerRepository.findAll());
        backup.put("sales", saleRepository.findAllByOrderBySaleDateTimeDesc().stream().map(PosMapper::toSaleDto).toList());
        backup.put("ledgerPayments", ledgerPaymentRepository.findAll());
        backup.put("users", userRepository.findAll().stream()
                .map(u -> new UserDto(u.getId(), u.getUsername(), u.getFullName(), u.getRole(), u.isActive(),
                        u.getAuthProvider(), u.getAvatarUrl(), u.getGithubLogin(),
                        u.getCreatedAt() != null ? u.getCreatedAt().toString() : null))
                .toList());
        return backup;
    }
}
