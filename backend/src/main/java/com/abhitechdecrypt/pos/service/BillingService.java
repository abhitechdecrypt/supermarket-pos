package com.abhitechdecrypt.pos.service;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.model.*;
import com.abhitechdecrypt.pos.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class BillingService {

    private final SaleRepository saleRepository;
    private final StockBatchRepository stockBatchRepository;
    private final CustomerRepository customerRepository;
    private final UserRepository userRepository;

    public BillingService(SaleRepository saleRepository,
                          StockBatchRepository stockBatchRepository,
                          CustomerRepository customerRepository,
                          UserRepository userRepository) {
        this.saleRepository = saleRepository;
        this.stockBatchRepository = stockBatchRepository;
        this.customerRepository = customerRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public SaleDto createSale(SaleRequest req, String username) {
        if (req.items() == null || req.items().isEmpty()) {
            throw new IllegalArgumentException("Cart cannot be empty");
        }

        User cashier = userRepository.findByUsername(username).orElse(null);
        Customer customer = null;
        if (req.customerId() != null) {
            customer = customerRepository.findById(req.customerId())
                    .orElseThrow(() -> new IllegalArgumentException("Customer not found"));
        }

        Sale sale = new Sale();
        sale.setInvoiceNumber(generateInvoiceNumber());
        sale.setCustomer(customer);
        sale.setCashier(cashier);
        sale.setPaymentMode(req.paymentMode());
        sale.setSaleDateTime(LocalDateTime.now());
        sale.setNotes(req.notes());

        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal discountTotal = BigDecimal.ZERO;
        BigDecimal taxableTotal = BigDecimal.ZERO;
        BigDecimal cgstTotal = BigDecimal.ZERO;
        BigDecimal sgstTotal = BigDecimal.ZERO;
        BigDecimal grandTotal = BigDecimal.ZERO;

        for (SaleItemRequest itemReq : req.items()) {
            if (itemReq.quantity() == null || itemReq.quantity() <= 0) {
                throw new IllegalArgumentException("Invalid item quantity");
            }
            StockBatch batch = stockBatchRepository.findById(itemReq.stockBatchId())
                    .orElseThrow(() -> new IllegalArgumentException("Stock batch not found: " + itemReq.stockBatchId()));

            if (batch.getRemainingQuantity() < itemReq.quantity()) {
                throw new IllegalArgumentException("Insufficient stock for " + batch.getProduct().getName()
                        + " (Label " + batch.getStoreBarcode() + ", Available: " + batch.getRemainingQuantity() + ")");
            }

            // Deduct stock atomically from this specific store label & batch
            batch.setRemainingQuantity(batch.getRemainingQuantity() - itemReq.quantity());
            stockBatchRepository.save(batch);

            BigDecimal qty = BigDecimal.valueOf(itemReq.quantity());
            BigDecimal unitPrice = batch.getSellingPrice();
            BigDecimal discPct = itemReq.overrideDiscountPercent() != null
                    ? itemReq.overrideDiscountPercent()
                    : batch.getDiscountPercent();
            if (discPct.compareTo(BigDecimal.ZERO) < 0) discPct = BigDecimal.ZERO;
            if (discPct.compareTo(BigDecimal.valueOf(100)) > 0) discPct = BigDecimal.valueOf(100);

            BigDecimal grossLine = unitPrice.multiply(qty).setScale(2, RoundingMode.HALF_UP);
            BigDecimal discAmount = grossLine.multiply(discPct)
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            BigDecimal lineNetTotal = grossLine.subtract(discAmount).setScale(2, RoundingMode.HALF_UP);

            // GST-inclusive retail calculation: extract taxable value & split CGST/SGST 50:50
            BigDecimal gstRate = batch.getProduct().getGstRate();
            BigDecimal divisor = BigDecimal.ONE.add(gstRate.divide(BigDecimal.valueOf(100), 6, RoundingMode.HALF_UP));
            BigDecimal lineTaxable = lineNetTotal.divide(divisor, 2, RoundingMode.HALF_UP);
            BigDecimal lineGst = lineNetTotal.subtract(lineTaxable);
            BigDecimal lineCgst = lineGst.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
            BigDecimal lineSgst = lineGst.subtract(lineCgst);

            SaleItem saleItem = new SaleItem();
            saleItem.setSale(sale);
            saleItem.setProduct(batch.getProduct());
            saleItem.setStockBatch(batch);
            saleItem.setStoreBarcode(batch.getStoreBarcode());
            saleItem.setProductNameSnapshot(batch.getProduct().getName());
            saleItem.setBatchNumberSnapshot(batch.getBatchNumber());
            saleItem.setQuantity(itemReq.quantity());
            saleItem.setUnitPrice(unitPrice);
            saleItem.setDiscountPercent(discPct);
            saleItem.setDiscountAmount(discAmount);
            saleItem.setGstRate(gstRate);
            saleItem.setTaxableAmount(lineTaxable);
            saleItem.setCgstAmount(lineCgst);
            saleItem.setSgstAmount(lineSgst);
            saleItem.setLineTotal(lineNetTotal);
            saleItem.setPurchasePriceSnapshot(batch.getPurchasePrice());

            sale.getItems().add(saleItem);

            subtotal = subtotal.add(grossLine);
            discountTotal = discountTotal.add(discAmount);
            taxableTotal = taxableTotal.add(lineTaxable);
            cgstTotal = cgstTotal.add(lineCgst);
            sgstTotal = sgstTotal.add(lineSgst);
            grandTotal = grandTotal.add(lineNetTotal);
        }

        BigDecimal paid = req.amountPaid() != null ? req.amountPaid() : grandTotal;
        if (req.paymentMode() == PaymentMode.CREDIT) {
            paid = req.amountPaid() != null ? req.amountPaid() : BigDecimal.ZERO;
        }
        if (paid.compareTo(grandTotal) > 0) {
            paid = grandTotal;
        }
        BigDecimal due = grandTotal.subtract(paid).max(BigDecimal.ZERO);

        if (due.compareTo(BigDecimal.ZERO) > 0 && customer == null) {
            throw new IllegalArgumentException("Please select or register a Customer for credit/due billing");
        }

        sale.setSubtotal(subtotal);
        sale.setDiscountTotal(discountTotal);
        sale.setTaxableAmount(taxableTotal);
        sale.setCgstTotal(cgstTotal);
        sale.setSgstTotal(sgstTotal);
        sale.setGstTotal(cgstTotal.add(sgstTotal));
        sale.setGrandTotal(grandTotal);
        sale.setAmountPaid(paid);
        sale.setDueAmount(due);

        Sale saved = saleRepository.save(sale);

        if (customer != null) {
            customer.setTotalSpent(customer.getTotalSpent().add(grandTotal));
            if (due.compareTo(BigDecimal.ZERO) > 0) {
                customer.setCreditBalance(customer.getCreditBalance().add(due));
            }
            customerRepository.save(customer);
        }

        return PosMapper.toSaleDto(saved);
    }

    public List<SaleDto> listSales() {
        return saleRepository.findAllByOrderBySaleDateTimeDesc().stream()
                .map(PosMapper::toSaleDto)
                .toList();
    }

    public SaleDto getSale(Long id) {
        return saleRepository.findById(id)
                .map(PosMapper::toSaleDto)
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found"));
    }

    private String generateInvoiceNumber() {
        String datePart = DateTimeFormatter.ofPattern("yyyyMMdd").format(LocalDate.now());
        long count = saleRepository.count() + 1;
        return String.format("INV-%s-%04d", datePart, count);
    }
}
