package com.abhitechdecrypt.pos.dto;

import com.abhitechdecrypt.pos.model.PaymentMode;
import com.abhitechdecrypt.pos.model.Role;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public class PosDtos {

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}

    public record AuthResponse(
            String token,
            Long id,
            String username,
            String fullName,
            Role role,
            String authProvider,
            String avatarUrl,
            String githubLogin
    ) {}

    public record AuthProvidersResponse(
            boolean githubConfigured,
            String githubAuthUrl,
            String callbackUrl
    ) {}

    public record GitHubSetupRequest(
            @NotBlank String clientId,
            @NotBlank String clientSecret,
            String adminUsernames
    ) {}

    public record CreateUserRequest(
            @NotBlank String username,
            @NotBlank String fullName,
            @NotBlank String password,
            @NotNull Role role
    ) {}

    public record UserDto(
            Long id,
            String username,
            String fullName,
            Role role,
            boolean active,
            String authProvider,
            String avatarUrl,
            String githubLogin,
            String createdAt
    ) {}

    public record CategoryRequest(
            @NotBlank String name,
            String description,
            String colorHex,
            String aisleCode
    ) {}

    public record ProductRequest(
            @NotBlank String name,
            @NotNull Long categoryId,
            @NotBlank String brand,
            @NotBlank String unit,
            String hsnCode,
            @NotNull BigDecimal gstRate,
            @NotBlank String manufacturerBarcode,
            Integer minStockThreshold,
            BigDecimal lastPurchasePrice,
            BigDecimal lastSellingPrice,
            BigDecimal lastDiscountPercent,
            Integer shelfLifeDays
    ) {}

    public record ProductDto(
            Long id,
            String name,
            Long categoryId,
            String categoryName,
            String categoryColor,
            String aisleCode,
            String brand,
            String unit,
            String hsnCode,
            BigDecimal gstRate,
            String manufacturerBarcode,
            Integer minStockThreshold,
            BigDecimal lastPurchasePrice,
            BigDecimal lastSellingPrice,
            BigDecimal lastDiscountPercent,
            LocalDate lastMfgDate,
            LocalDate lastExpiryDate,
            Integer shelfLifeDays,
            Integer totalStock,
            boolean lowStock,
            boolean active
    ) {}

    public record ManufacturerScanResponse(
            boolean found,
            String rawScanned,
            String extractedBarcode,
            boolean datesEmbeddedInBarcode,
            LocalDate parsedMfgDate,
            LocalDate parsedExpiryDate,
            String parsedBatchNumber,
            ProductDto product
    ) {}

    public record StockInItemRequest(
            @NotNull Long productId,
            String manufacturerBarcodeScanned,
            String batchNumber,
            LocalDate mfgDate,
            LocalDate expiryDate,
            LocalDate stockInDate,
            @NotNull BigDecimal purchasePrice,
            @NotNull BigDecimal sellingPrice,
            BigDecimal discountPercent,
            @NotNull Integer quantity
    ) {}

    public record StockInRequest(
            Long supplierId,
            String supplierInvoiceNo,
            LocalDate purchaseDate,
            BigDecimal paidAmount,
            String notes,
            @NotNull List<StockInItemRequest> items
    ) {}

    public record StockBatchDto(
            Long id,
            Long productId,
            String productName,
            String brand,
            String categoryName,
            String categoryColor,
            String aisleCode,
            String unit,
            BigDecimal gstRate,
            String manufacturerBarcode,
            String storeBarcode,
            String batchNumber,
            LocalDate mfgDate,
            LocalDate expiryDate,
            LocalDate stockInDate,
            BigDecimal purchasePrice,
            BigDecimal sellingPrice,
            BigDecimal discountPercent,
            BigDecimal netSellingPrice,
            Integer initialQuantity,
            Integer remainingQuantity,
            Integer labelPrintedCount,
            String supplierName,
            String purchaseNumber,
            String expiryStatus, // HEALTHY, NEAR_EXPIRY, EXPIRED
            long daysToExpiry
    ) {}

    public record StoreScanResponse(
            boolean found,
            String scannedCode,
            String matchType, // STORE_LABEL or MANUFACTURER_FALLBACK
            StockBatchDto batch,
            String warningMessage
    ) {}

    public record SaleItemRequest(
            @NotNull Long stockBatchId,
            @NotNull Integer quantity,
            BigDecimal overrideDiscountPercent
    ) {}

    public record SaleRequest(
            Long customerId,
            @NotNull PaymentMode paymentMode,
            @NotNull BigDecimal amountPaid,
            String notes,
            @NotNull List<SaleItemRequest> items
    ) {}

    public record SaleItemDto(
            Long id,
            Long productId,
            Long stockBatchId,
            String storeBarcode,
            String productName,
            String batchNumber,
            Integer quantity,
            BigDecimal unitPrice,
            BigDecimal discountPercent,
            BigDecimal discountAmount,
            BigDecimal gstRate,
            BigDecimal taxableAmount,
            BigDecimal cgstAmount,
            BigDecimal sgstAmount,
            BigDecimal lineTotal
    ) {}

    public record SaleDto(
            Long id,
            String invoiceNumber,
            Long customerId,
            String customerName,
            String customerPhone,
            String cashierName,
            BigDecimal subtotal,
            BigDecimal discountTotal,
            BigDecimal taxableAmount,
            BigDecimal cgstTotal,
            BigDecimal sgstTotal,
            BigDecimal gstTotal,
            BigDecimal grandTotal,
            PaymentMode paymentMode,
            BigDecimal amountPaid,
            BigDecimal dueAmount,
            String saleDateTime,
            String notes,
            List<SaleItemDto> items
    ) {}

    public record CustomerRequest(
            @NotBlank String name,
            @NotBlank String phone,
            String email,
            String address,
            String gstin
    ) {}

    public record SupplierRequest(
            @NotBlank String name,
            String contactPerson,
            @NotBlank String phone,
            String email,
            String gstin,
            String address
    ) {}

    public record SettleLedgerRequest(
            @NotNull BigDecimal amount,
            @NotNull PaymentMode paymentMode,
            String referenceNo,
            String notes
    ) {}
}
