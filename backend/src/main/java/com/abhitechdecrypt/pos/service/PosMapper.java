package com.abhitechdecrypt.pos.service;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.model.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

public final class PosMapper {

    private PosMapper() {}

    public static ProductDto toProductDto(Product p, int totalStock) {
        return new ProductDto(
                p.getId(),
                p.getName(),
                p.getCategory().getId(),
                p.getCategory().getName(),
                p.getCategory().getColorHex(),
                p.getCategory().getAisleCode(),
                p.getBrand(),
                p.getUnit(),
                p.getHsnCode(),
                p.getGstRate(),
                p.getManufacturerBarcode(),
                p.getMinStockThreshold(),
                p.getLastPurchasePrice(),
                p.getLastSellingPrice(),
                p.getLastDiscountPercent(),
                p.getLastMfgDate(),
                p.getLastExpiryDate(),
                p.getShelfLifeDays(),
                totalStock,
                totalStock <= p.getMinStockThreshold(),
                p.isActive()
        );
    }

    public static StockBatchDto toStockBatchDto(StockBatch b, int nearExpiryDays) {
        LocalDate today = LocalDate.now();
        long daysToExpiry = 9999;
        String expiryStatus = "HEALTHY";
        if (b.getExpiryDate() != null) {
            daysToExpiry = ChronoUnit.DAYS.between(today, b.getExpiryDate());
            if (daysToExpiry < 0) {
                expiryStatus = "EXPIRED";
            } else if (daysToExpiry <= nearExpiryDays) {
                expiryStatus = "NEAR_EXPIRY";
            }
        }
        BigDecimal discFactor = BigDecimal.ONE.subtract(
                b.getDiscountPercent().divide(BigDecimal.valueOf(100), 6, RoundingMode.HALF_UP));
        BigDecimal netPrice = b.getSellingPrice().multiply(discFactor).setScale(2, RoundingMode.HALF_UP);

        return new StockBatchDto(
                b.getId(),
                b.getProduct().getId(),
                b.getProduct().getName(),
                b.getProduct().getBrand(),
                b.getProduct().getCategory().getName(),
                b.getProduct().getCategory().getColorHex(),
                b.getProduct().getCategory().getAisleCode(),
                b.getProduct().getUnit(),
                b.getProduct().getGstRate(),
                b.getProduct().getManufacturerBarcode(),
                b.getStoreBarcode(),
                b.getBatchNumber(),
                b.getMfgDate(),
                b.getExpiryDate(),
                b.getStockInDate(),
                b.getPurchasePrice(),
                b.getSellingPrice(),
                b.getDiscountPercent(),
                netPrice,
                b.getInitialQuantity(),
                b.getRemainingQuantity(),
                b.getLabelPrintedCount(),
                b.getSupplier() != null ? b.getSupplier().getName() : null,
                b.getPurchaseOrder() != null ? b.getPurchaseOrder().getPurchaseNumber() : null,
                expiryStatus,
                daysToExpiry
        );
    }

    public static SaleDto toSaleDto(Sale s) {
        List<SaleItemDto> itemDtos = s.getItems().stream()
                .map(i -> new SaleItemDto(
                        i.getId(),
                        i.getProduct().getId(),
                        i.getStockBatch().getId(),
                        i.getStoreBarcode(),
                        i.getProductNameSnapshot(),
                        i.getBatchNumberSnapshot(),
                        i.getQuantity(),
                        i.getUnitPrice(),
                        i.getDiscountPercent(),
                        i.getDiscountAmount(),
                        i.getGstRate(),
                        i.getTaxableAmount(),
                        i.getCgstAmount(),
                        i.getSgstAmount(),
                        i.getLineTotal()
                )).toList();

        return new SaleDto(
                s.getId(),
                s.getInvoiceNumber(),
                s.getCustomer() != null ? s.getCustomer().getId() : null,
                s.getCustomer() != null ? s.getCustomer().getName() : "Walk-in Customer",
                s.getCustomer() != null ? s.getCustomer().getPhone() : null,
                s.getCashier() != null ? s.getCashier().getFullName() : "System",
                s.getSubtotal(),
                s.getDiscountTotal(),
                s.getTaxableAmount(),
                s.getCgstTotal(),
                s.getSgstTotal(),
                s.getGstTotal(),
                s.getGrandTotal(),
                s.getPaymentMode(),
                s.getAmountPaid(),
                s.getDueAmount(),
                s.getSaleDateTime().toString(),
                s.getNotes(),
                itemDtos
        );
    }
}
