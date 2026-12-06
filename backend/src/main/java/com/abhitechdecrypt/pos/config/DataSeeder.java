package com.abhitechdecrypt.pos.config;

import com.abhitechdecrypt.pos.model.*;
import com.abhitechdecrypt.pos.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final SupplierRepository supplierRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final StockBatchRepository stockBatchRepository;
    private final CustomerRepository customerRepository;
    private final SaleRepository saleRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(UserRepository userRepository,
                      CategoryRepository categoryRepository,
                      ProductRepository productRepository,
                      SupplierRepository supplierRepository,
                      PurchaseOrderRepository purchaseOrderRepository,
                      StockBatchRepository stockBatchRepository,
                      CustomerRepository customerRepository,
                      SaleRepository saleRepository,
                      PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
        this.supplierRepository = supplierRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.stockBatchRepository = stockBatchRepository;
        this.customerRepository = customerRepository;
        this.saleRepository = saleRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }

        // Users (Module 9)
        User admin = new User();
        admin.setUsername("admin");
        admin.setFullName("Arjun Mehta (Store Admin)");
        admin.setPasswordHash(passwordEncoder.encode("admin123"));
        admin.setRole(Role.ADMIN);
        admin.setActive(true);
        userRepository.save(admin);

        User cashier = new User();
        cashier.setUsername("cashier");
        cashier.setFullName("Priya Nair (POS Cashier)");
        cashier.setPasswordHash(passwordEncoder.encode("cashier123"));
        cashier.setRole(Role.CASHIER);
        cashier.setActive(true);
        userRepository.save(cashier);

        // Categories (Module 1)
        Category dairy = saveCat("Dairy & Bakery", "Fresh milk, paneer, butter, bread", "#06b6d4", "A1");
        Category staples = saveCat("Staples & Grains", "Basmati rice, atta, pulses, cooking oils", "#f59e0b", "A2");
        Category beverages = saveCat("Beverages & Snacks", "Tea, coffee, biscuits, juices", "#10b981", "B1");
        Category personal = saveCat("Personal Care", "Soaps, shampoos, oral care", "#8b5cf6", "B2");
        Category homeCare = saveCat("Home & Hygiene", "Detergents, cleaners, tissues", "#ec4899", "C1");

        // Suppliers (Module 7)
        Supplier s1 = new Supplier();
        s1.setName("Metro Cash & Carry Wholesale");
        s1.setContactPerson("Rakesh Sharma");
        s1.setPhone("9811122334");
        s1.setEmail("orders@metrowholesale.in");
        s1.setGstin("27AABCM1234F1Z2");
        s1.setAddress("APMC Market Yard, Phase 2");
        s1.setTotalPayable(BigDecimal.valueOf(4500.00));
        s1 = supplierRepository.save(s1);

        Supplier s2 = new Supplier();
        s2.setName("Amul & Fresh Dairy Distributors");
        s2.setContactPerson("Suresh Patel");
        s2.setPhone("9822233445");
        s2.setEmail("supply@freshdairy.in");
        s2.setGstin("27AABCA8876D1Z9");
        s2.setAddress("Plot 44, Cold Chain Hub");
        s2.setTotalPayable(BigDecimal.ZERO);
        s2 = supplierRepository.save(s2);

        // Products (Module 1)
        LocalDate today = LocalDate.now();
        Product p1 = saveProd("Amul Gold Full Cream Milk 1L", dairy, "Amul", "PACK", "0401", "0", "8901262010016", 15,
                58, 66, 0, today.minusDays(1), today.plusDays(4), 5);
        Product p2 = saveProd("Aashirvaad Shudh Chakki Atta 5kg", staples, "Aashirvaad", "PACK", "1101", "5", "8901725121105", 8,
                215, 265, 5, today.minusDays(20), today.plusDays(120), 140);
        Product p3 = saveProd("Tata Tea Gold 500g", beverages, "Tata", "PACK", "0902", "5", "8901058852424", 10,
                230, 290, 8, today.minusDays(30), today.plusDays(300), 330);
        Product p4 = saveProd("Britannia Good Day Butter 200g", beverages, "Britannia", "PACK", "1905", "18", "8901063139336", 12,
                32, 42, 5, today.minusDays(45), today.plusDays(14), 60);
        Product p5 = saveProd("Dove Cream Beauty Bar 3x100g", personal, "Dove", "PACK", "3401", "18", "8901030791239", 10,
                148, 195, 10, today.minusDays(60), today.plusDays(500), 560);
        Product p6 = saveProd("Surf Excel Matic Liquid 1L", homeCare, "Surf Excel", "BOTTLE", "3402", "18", "8901030841101", 6,
                175, 230, 7, today.minusDays(90), today.plusDays(365), 455);
        Product p7 = saveProd("Fresh Paneer Vacuum Pack 200g", dairy, "Mother Dairy", "PACK", "0406", "5", "8901648001122", 10,
                72, 92, 0, today.minusDays(12), today.minusDays(2), 10);

        // Purchase Orders (Module 2 & 7)
        PurchaseOrder po1 = new PurchaseOrder();
        po1.setPurchaseNumber("PO-20261201-0001");
        po1.setSupplier(s1);
        po1.setSupplierInvoiceNo("MTR-8892");
        po1.setPurchaseDate(today.minusDays(5));
        po1.setTotalAmount(BigDecimal.valueOf(18500.00));
        po1.setPaidAmount(BigDecimal.valueOf(14000.00));
        po1.setDueAmount(BigDecimal.valueOf(4500.00));
        po1.setPaymentStatus(PaymentStatus.PARTIAL);
        po1.setReceivedBy("admin");
        po1 = purchaseOrderRepository.save(po1);

        PurchaseOrder po2 = new PurchaseOrder();
        po2.setPurchaseNumber("PO-20261205-0002");
        po2.setSupplier(s2);
        po2.setSupplierInvoiceNo("AML-4410");
        po2.setPurchaseDate(today.minusDays(1));
        po2.setTotalAmount(BigDecimal.valueOf(4800.00));
        po2.setPaidAmount(BigDecimal.valueOf(4800.00));
        po2.setDueAmount(BigDecimal.ZERO);
        po2.setPaymentStatus(PaymentStatus.PAID);
        po2.setReceivedBy("admin");
        po2 = purchaseOrderRepository.save(po2);

        // Stock Batches with unique Store Barcodes (Module 2, 3, 5)
        StockBatch b1 = saveBatch(p1, po2, s2, "ADM2612061001", "AM-01", today.minusDays(1), today.plusDays(4), today.minusDays(1), 58, 66, 0, 40, 32, 40);
        StockBatch b2 = saveBatch(p2, po1, s1, "ADM2612061002", "AT-55", today.minusDays(20), today.plusDays(120), today.minusDays(5), 215, 265, 5, 25, 19, 25);
        StockBatch b3 = saveBatch(p3, po1, s1, "ADM2612061003", "TT-19", today.minusDays(30), today.plusDays(300), today.minusDays(5), 230, 290, 8, 20, 14, 20);
        StockBatch b4 = saveBatch(p4, po1, s1, "ADM2612061004", "GD-08", today.minusDays(45), today.plusDays(14), today.minusDays(5), 32, 42, 5, 30, 8, 30); // Low stock + near expiry
        StockBatch b5 = saveBatch(p5, po1, s1, "ADM2612061005", "DV-77", today.minusDays(60), today.plusDays(500), today.minusDays(5), 148, 195, 10, 24, 18, 24);
        StockBatch b6 = saveBatch(p6, po1, s1, "ADM2612061006", "SE-33", today.minusDays(90), today.plusDays(365), today.minusDays(5), 175, 230, 7, 15, 4, 15); // Low stock
        saveBatch(p7, po2, s2, "ADM2612061007", "PN-02", today.minusDays(12), today.minusDays(2), today.minusDays(10), 72, 92, 0, 10, 3, 10); // Expired alert sample

        // Customers (Module 6)
        Customer c1 = new Customer();
        c1.setName("Sneha Kulkarni");
        c1.setPhone("9890011223");
        c1.setEmail("sneha.k@example.com");
        c1.setAddress("Flat 402, Green Park Residency");
        c1.setCreditBalance(BigDecimal.valueOf(420.00));
        c1.setTotalSpent(BigDecimal.valueOf(2450.00));
        c1 = customerRepository.save(c1);

        Customer c2 = new Customer();
        c2.setName("Vikram Joshi");
        c2.setPhone("9876543210");
        c2.setAddress("Bungalow 9, Lakeview Lane");
        c2.setCreditBalance(BigDecimal.ZERO);
        c2.setTotalSpent(BigDecimal.valueOf(1380.00));
        c2 = customerRepository.save(c2);

        // Historical Sample Sales across last 4 days (Module 4 & 8)
        seedSale("INV-20261204-0001", c1, cashier, PaymentMode.UPI, today.minusDays(2).atTime(11, 20), BigDecimal.valueOf(420), List.of(
                new SeedLine(b2, 2),
                new SeedLine(b3, 1),
                new SeedLine(b5, 1)
        ));
        seedSale("INV-20261205-0002", c2, cashier, PaymentMode.CARD, today.minusDays(1).atTime(18, 15), BigDecimal.ZERO, List.of(
                new SeedLine(b1, 3),
                new SeedLine(b4, 4),
                new SeedLine(b6, 2)
        ));
        seedSale("INV-20261206-0003", null, cashier, PaymentMode.CASH, LocalDateTime.now().minusHours(2), BigDecimal.ZERO, List.of(
                new SeedLine(b1, 2),
                new SeedLine(b3, 2),
                new SeedLine(b5, 1)
        ));
    }

    private Category saveCat(String name, String desc, String color, String aisle) {
        Category c = new Category();
        c.setName(name);
        c.setDescription(desc);
        c.setColorHex(color);
        c.setAisleCode(aisle);
        return categoryRepository.save(c);
    }

    private Product saveProd(String name, Category cat, String brand, String unit, String hsn, String gst,
                             String mfgBarcode, int minStock, double lastPur, double lastSell, double lastDisc,
                             LocalDate mfg, LocalDate exp, int shelfDays) {
        Product p = new Product();
        p.setName(name);
        p.setCategory(cat);
        p.setBrand(brand);
        p.setUnit(unit);
        p.setHsnCode(hsn);
        p.setGstRate(new BigDecimal(gst));
        p.setManufacturerBarcode(mfgBarcode);
        p.setMinStockThreshold(minStock);
        p.setLastPurchasePrice(BigDecimal.valueOf(lastPur));
        p.setLastSellingPrice(BigDecimal.valueOf(lastSell));
        p.setLastDiscountPercent(BigDecimal.valueOf(lastDisc));
        p.setLastMfgDate(mfg);
        p.setLastExpiryDate(exp);
        p.setShelfLifeDays(shelfDays);
        return productRepository.save(p);
    }

    private StockBatch saveBatch(Product prod, PurchaseOrder po, Supplier sup, String storeBarcode, String batchNo,
                                 LocalDate mfg, LocalDate exp, LocalDate stockIn, double purPrice, double sellPrice,
                                 double disc, int initQty, int remQty, int printed) {
        StockBatch b = new StockBatch();
        b.setProduct(prod);
        b.setPurchaseOrder(po);
        b.setSupplier(sup);
        b.setManufacturerBarcodeScanned(prod.getManufacturerBarcode());
        b.setStoreBarcode(storeBarcode);
        b.setBatchNumber(batchNo);
        b.setMfgDate(mfg);
        b.setExpiryDate(exp);
        b.setStockInDate(stockIn);
        b.setPurchasePrice(BigDecimal.valueOf(purPrice));
        b.setSellingPrice(BigDecimal.valueOf(sellPrice));
        b.setDiscountPercent(BigDecimal.valueOf(disc));
        b.setInitialQuantity(initQty);
        b.setRemainingQuantity(remQty);
        b.setLabelPrintedCount(printed);
        b.setLastLabelPrintedAt(LocalDateTime.now().minusDays(1));
        return stockBatchRepository.save(b);
    }

    private record SeedLine(StockBatch batch, int qty) {}

    private void seedSale(String invoiceNo, Customer cust, User cashier, PaymentMode mode,
                          LocalDateTime time, BigDecimal dueOverride, List<SeedLine> lines) {
        Sale sale = new Sale();
        sale.setInvoiceNumber(invoiceNo);
        sale.setCustomer(cust);
        sale.setCashier(cashier);
        sale.setPaymentMode(mode);
        sale.setSaleDateTime(time);

        BigDecimal sub = BigDecimal.ZERO, disc = BigDecimal.ZERO, tax = BigDecimal.ZERO,
                cgst = BigDecimal.ZERO, sgst = BigDecimal.ZERO, grand = BigDecimal.ZERO;

        for (SeedLine l : lines) {
            StockBatch b = l.batch();
            BigDecimal q = BigDecimal.valueOf(l.qty());
            BigDecimal gross = b.getSellingPrice().multiply(q).setScale(2, RoundingMode.HALF_UP);
            BigDecimal dAmt = gross.multiply(b.getDiscountPercent()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            BigDecimal net = gross.subtract(dAmt);
            BigDecimal rate = b.getProduct().getGstRate();
            BigDecimal div = BigDecimal.ONE.add(rate.divide(BigDecimal.valueOf(100), 6, RoundingMode.HALF_UP));
            BigDecimal tAmt = net.divide(div, 2, RoundingMode.HALF_UP);
            BigDecimal gAmt = net.subtract(tAmt);
            BigDecimal cAmt = gAmt.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
            BigDecimal sAmt = gAmt.subtract(cAmt);

            SaleItem si = new SaleItem();
            si.setSale(sale);
            si.setProduct(b.getProduct());
            si.setStockBatch(b);
            si.setStoreBarcode(b.getStoreBarcode());
            si.setProductNameSnapshot(b.getProduct().getName());
            si.setBatchNumberSnapshot(b.getBatchNumber());
            si.setQuantity(l.qty());
            si.setUnitPrice(b.getSellingPrice());
            si.setDiscountPercent(b.getDiscountPercent());
            si.setDiscountAmount(dAmt);
            si.setGstRate(rate);
            si.setTaxableAmount(tAmt);
            si.setCgstAmount(cAmt);
            si.setSgstAmount(sAmt);
            si.setLineTotal(net);
            si.setPurchasePriceSnapshot(b.getPurchasePrice());
            sale.getItems().add(si);

            sub = sub.add(gross);
            disc = disc.add(dAmt);
            tax = tax.add(tAmt);
            cgst = cgst.add(cAmt);
            sgst = sgst.add(sAmt);
            grand = grand.add(net);
        }

        sale.setSubtotal(sub);
        sale.setDiscountTotal(disc);
        sale.setTaxableAmount(tax);
        sale.setCgstTotal(cgst);
        sale.setSgstTotal(sgst);
        sale.setGstTotal(cgst.add(sgst));
        sale.setGrandTotal(grand);
        sale.setDueAmount(dueOverride);
        sale.setAmountPaid(grand.subtract(dueOverride).max(BigDecimal.ZERO));
        saleRepository.save(sale);
    }
}
