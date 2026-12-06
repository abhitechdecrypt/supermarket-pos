package com.abhitechdecrypt.pos.service;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.model.*;
import com.abhitechdecrypt.pos.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class InventoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final SupplierRepository supplierRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final StockBatchRepository stockBatchRepository;
    private final BarcodeParserService barcodeParserService;

    @Value("${app.store.near-expiry-days:30}")
    private int nearExpiryDays;

    public InventoryService(CategoryRepository categoryRepository,
                            ProductRepository productRepository,
                            SupplierRepository supplierRepository,
                            PurchaseOrderRepository purchaseOrderRepository,
                            StockBatchRepository stockBatchRepository,
                            BarcodeParserService barcodeParserService) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
        this.supplierRepository = supplierRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.stockBatchRepository = stockBatchRepository;
        this.barcodeParserService = barcodeParserService;
    }

    public List<Category> listCategories() {
        return categoryRepository.findAll();
    }

    public Category saveCategory(Long id, CategoryRequest req) {
        Category c = id != null
                ? categoryRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Category not found"))
                : new Category();
        c.setName(req.name().trim());
        c.setDescription(req.description());
        if (req.colorHex() != null && !req.colorHex().isBlank()) c.setColorHex(req.colorHex());
        if (req.aisleCode() != null && !req.aisleCode().isBlank()) c.setAisleCode(req.aisleCode());
        return categoryRepository.save(c);
    }

    public List<ProductDto> listProducts() {
        List<StockBatch> allBatches = stockBatchRepository.findAll();
        Map<Long, Integer> stockMap = new HashMap<>();
        for (StockBatch b : allBatches) {
            if (b.isActive() && b.getRemainingQuantity() > 0) {
                stockMap.merge(b.getProduct().getId(), b.getRemainingQuantity(), Integer::sum);
            }
        }
        return productRepository.findAll().stream()
                .map(p -> PosMapper.toProductDto(p, stockMap.getOrDefault(p.getId(), 0)))
                .toList();
    }

    @Transactional
    public ProductDto saveProduct(Long id, ProductRequest req) {
        Category cat = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new IllegalArgumentException("Category not found"));
        Product p = id != null
                ? productRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Product not found"))
                : new Product();

        productRepository.findByManufacturerBarcode(req.manufacturerBarcode().trim()).ifPresent(existing -> {
            if (id == null || !existing.getId().equals(id)) {
                throw new IllegalArgumentException("Manufacturer barcode already mapped to: " + existing.getName());
            }
        });

        p.setName(req.name().trim());
        p.setCategory(cat);
        p.setBrand(req.brand().trim());
        p.setUnit(req.unit().trim().toUpperCase());
        p.setHsnCode(req.hsnCode());
        p.setGstRate(req.gstRate());
        p.setManufacturerBarcode(req.manufacturerBarcode().trim());
        p.setMinStockThreshold(req.minStockThreshold() != null ? req.minStockThreshold() : 10);
        if (req.lastPurchasePrice() != null) p.setLastPurchasePrice(req.lastPurchasePrice());
        if (req.lastSellingPrice() != null) p.setLastSellingPrice(req.lastSellingPrice());
        if (req.lastDiscountPercent() != null) p.setLastDiscountPercent(req.lastDiscountPercent());
        if (req.shelfLifeDays() != null) p.setShelfLifeDays(req.shelfLifeDays());

        Product saved = productRepository.save(p);
        int totalStock = stockBatchRepository.findByProductIdOrderByStockInDateDescIdDesc(saved.getId()).stream()
                .filter(StockBatch::isActive)
                .mapToInt(StockBatch::getRemainingQuantity)
                .sum();
        return PosMapper.toProductDto(saved, totalStock);
    }

    public ManufacturerScanResponse scanManufacturerBarcode(String rawScan) {
        var parsed = barcodeParserService.parseManufacturerScan(rawScan);
        Optional<Product> productOpt = productRepository.findByManufacturerBarcode(parsed.extractedBarcode());
        if (productOpt.isEmpty()) {
            return new ManufacturerScanResponse(
                    false, rawScan, parsed.extractedBarcode(), parsed.datesEmbedded(),
                    parsed.mfgDate(), parsed.expiryDate(), parsed.batchNumber(), null
            );
        }
        Product p = productOpt.get();
        int totalStock = stockBatchRepository.findByProductIdOrderByStockInDateDescIdDesc(p.getId()).stream()
                .filter(StockBatch::isActive)
                .mapToInt(StockBatch::getRemainingQuantity)
                .sum();

        LocalDate mfg = parsed.mfgDate() != null ? parsed.mfgDate() : p.getLastMfgDate();
        LocalDate exp = parsed.expiryDate();
        if (exp == null) {
            if (p.getShelfLifeDays() != null && p.getShelfLifeDays() > 0) {
                exp = LocalDate.now().plusDays(p.getShelfLifeDays());
            } else {
                exp = p.getLastExpiryDate();
            }
        }

        return new ManufacturerScanResponse(
                true, rawScan, parsed.extractedBarcode(), parsed.datesEmbedded(),
                mfg, exp, parsed.batchNumber(), PosMapper.toProductDto(p, totalStock)
        );
    }

    @Transactional
    public List<StockBatchDto> receiveStockIn(StockInRequest req, String username) {
        if (req.items() == null || req.items().isEmpty()) {
            throw new IllegalArgumentException("At least one stock-in item is required");
        }
        Supplier supplier = null;
        if (req.supplierId() != null) {
            supplier = supplierRepository.findById(req.supplierId())
                    .orElseThrow(() -> new IllegalArgumentException("Supplier not found"));
        }

        LocalDate poDate = req.purchaseDate() != null ? req.purchaseDate() : LocalDate.now();
        BigDecimal totalPurchaseAmount = BigDecimal.ZERO;
        for (StockInItemRequest item : req.items()) {
            totalPurchaseAmount = totalPurchaseAmount.add(
                    item.purchasePrice().multiply(BigDecimal.valueOf(item.quantity())));
        }

        PurchaseOrder po = null;
        if (supplier != null) {
            po = new PurchaseOrder();
            po.setPurchaseNumber(generatePurchaseNumber());
            po.setSupplier(supplier);
            po.setSupplierInvoiceNo(req.supplierInvoiceNo());
            po.setPurchaseDate(poDate);
            po.setTotalAmount(totalPurchaseAmount);
            BigDecimal paid = req.paidAmount() != null ? req.paidAmount() : totalPurchaseAmount;
            if (paid.compareTo(totalPurchaseAmount) > 0) paid = totalPurchaseAmount;
            BigDecimal due = totalPurchaseAmount.subtract(paid);
            po.setPaidAmount(paid);
            po.setDueAmount(due);
            po.setPaymentStatus(due.compareTo(BigDecimal.ZERO) == 0 ? PaymentStatus.PAID
                    : (paid.compareTo(BigDecimal.ZERO) == 0 ? PaymentStatus.DUE : PaymentStatus.PARTIAL));
            po.setNotes(req.notes());
            po.setReceivedBy(username);
            po = purchaseOrderRepository.save(po);

            if (due.compareTo(BigDecimal.ZERO) > 0) {
                supplier.setTotalPayable(supplier.getTotalPayable().add(due));
                supplierRepository.save(supplier);
            }
        }

        List<StockBatchDto> createdBatches = new ArrayList<>();
        for (StockInItemRequest item : req.items()) {
            if (item.quantity() == null || item.quantity() <= 0) {
                throw new IllegalArgumentException("Quantity must be greater than zero");
            }
            Product product = productRepository.findById(item.productId())
                    .orElseThrow(() -> new IllegalArgumentException("Product not found: " + item.productId()));

            LocalDate stockInDate = item.stockInDate() != null ? item.stockInDate() : LocalDate.now();
            BigDecimal discount = item.discountPercent() != null ? item.discountPercent() : BigDecimal.ZERO;

            StockBatch batch = new StockBatch();
            batch.setProduct(product);
            batch.setPurchaseOrder(po);
            batch.setSupplier(supplier);
            batch.setManufacturerBarcodeScanned(
                    item.manufacturerBarcodeScanned() != null && !item.manufacturerBarcodeScanned().isBlank()
                            ? item.manufacturerBarcodeScanned()
                            : product.getManufacturerBarcode());
            batch.setStoreBarcode(generateUniqueStoreBarcode());
            batch.setBatchNumber(item.batchNumber() != null && !item.batchNumber().isBlank()
                    ? item.batchNumber().trim()
                    : "B-" + DateTimeFormatter.ofPattern("yyMMdd").format(stockInDate));
            batch.setMfgDate(item.mfgDate());
            batch.setExpiryDate(item.expiryDate());
            batch.setStockInDate(stockInDate);
            batch.setPurchasePrice(item.purchasePrice());
            batch.setSellingPrice(item.sellingPrice());
            batch.setDiscountPercent(discount);
            batch.setInitialQuantity(item.quantity());
            batch.setRemainingQuantity(item.quantity());
            batch.setLabelPrintedCount(0);
            batch.setActive(true);
            batch = stockBatchRepository.save(batch);

            // Remember latest prices and dates on the Product for future Stock-Ins
            product.setLastPurchasePrice(item.purchasePrice());
            product.setLastSellingPrice(item.sellingPrice());
            product.setLastDiscountPercent(discount);
            if (item.mfgDate() != null) product.setLastMfgDate(item.mfgDate());
            if (item.expiryDate() != null) {
                product.setLastExpiryDate(item.expiryDate());
                if (item.mfgDate() != null) {
                    long shelf = ChronoUnit.DAYS.between(item.mfgDate(), item.expiryDate());
                    if (shelf > 0) product.setShelfLifeDays((int) shelf);
                }
            }
            productRepository.save(product);

            createdBatches.add(PosMapper.toStockBatchDto(batch, nearExpiryDays));
        }

        return createdBatches;
    }

    public List<StockBatchDto> listBatches() {
        return stockBatchRepository.findAllByOrderByStockInDateDescIdDesc().stream()
                .map(b -> PosMapper.toStockBatchDto(b, nearExpiryDays))
                .toList();
    }

    public StoreScanResponse scanStoreBarcodeForPos(String rawCode) {
        String code = rawCode == null ? "" : rawCode.trim();
        Optional<StockBatch> byStore = stockBatchRepository.findByStoreBarcode(code);
        if (byStore.isPresent()) {
            StockBatch b = byStore.get();
            StockBatchDto dto = PosMapper.toStockBatchDto(b, nearExpiryDays);
            String warning = buildBatchWarning(dto);
            return new StoreScanResponse(true, code, "STORE_LABEL", dto, warning);
        }

        // Fallback: check if user scanned manufacturer barcode
        var parsed = barcodeParserService.parseManufacturerScan(code);
        Optional<Product> prodOpt = productRepository.findByManufacturerBarcode(parsed.extractedBarcode());
        if (prodOpt.isPresent()) {
            List<StockBatch> activeBatches = stockBatchRepository
                    .findByProductIdAndRemainingQuantityGreaterThanOrderByExpiryDateAscIdAsc(prodOpt.get().getId(), 0);
            if (!activeBatches.isEmpty()) {
                StockBatchDto dto = PosMapper.toStockBatchDto(activeBatches.get(0), nearExpiryDays);
                String warn = "Matched via Manufacturer Barcode (FEFO batch " + dto.storeBarcode() + ").";
                String expWarn = buildBatchWarning(dto);
                if (expWarn != null) warn += " " + expWarn;
                return new StoreScanResponse(true, code, "MANUFACTURER_FALLBACK", dto, warn);
            }
        }
        return new StoreScanResponse(false, code, null, null, "No active store label or stock batch found for barcode: " + code);
    }

    @Transactional
    public StockBatchDto markLabelPrinted(Long batchId, int copies) {
        StockBatch b = stockBatchRepository.findById(batchId)
                .orElseThrow(() -> new IllegalArgumentException("Batch not found"));
        b.setLabelPrintedCount(b.getLabelPrintedCount() + Math.max(1, copies));
        b.setLastLabelPrintedAt(LocalDateTime.now());
        return PosMapper.toStockBatchDto(stockBatchRepository.save(b), nearExpiryDays);
    }

    @Transactional
    public StockBatchDto adjustBatchStock(Long batchId, int newRemainingQuantity) {
        if (newRemainingQuantity < 0) throw new IllegalArgumentException("Quantity cannot be negative");
        StockBatch b = stockBatchRepository.findById(batchId)
                .orElseThrow(() -> new IllegalArgumentException("Batch not found"));
        b.setRemainingQuantity(newRemainingQuantity);
        return PosMapper.toStockBatchDto(stockBatchRepository.save(b), nearExpiryDays);
    }

    public List<PurchaseOrder> listPurchaseOrders() {
        return purchaseOrderRepository.findAllByOrderByPurchaseDateDescIdDesc();
    }

    private String buildBatchWarning(StockBatchDto dto) {
        if (dto.remainingQuantity() <= 0) return "Out of stock in this batch!";
        if ("EXPIRED".equals(dto.expiryStatus())) return "ALERT: This batch is EXPIRED (" + dto.expiryDate() + ")!";
        if ("NEAR_EXPIRY".equals(dto.expiryStatus())) return "Near expiry: expires in " + dto.daysToExpiry() + " days.";
        return null;
    }

    private String generateUniqueStoreBarcode() {
        String datePart = DateTimeFormatter.ofPattern("yyMMdd").format(LocalDate.now());
        for (int i = 0; i < 20; i++) {
            int rand = 10000 + new Random().nextInt(90000);
            String candidate = "ADM" + datePart + rand;
            if (stockBatchRepository.findByStoreBarcode(candidate).isEmpty()) {
                return candidate;
            }
        }
        return "ADM" + System.currentTimeMillis();
    }

    private String generatePurchaseNumber() {
        String datePart = DateTimeFormatter.ofPattern("yyyyMMdd").format(LocalDate.now());
        long count = purchaseOrderRepository.count() + 1;
        return String.format("PO-%s-%04d", datePart, count);
    }
}
