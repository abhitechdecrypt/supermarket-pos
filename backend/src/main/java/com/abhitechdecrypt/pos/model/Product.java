package com.abhitechdecrypt.pos.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "products", indexes = {
        @Index(name = "idx_product_mfg_barcode", columnList = "manufacturerBarcode")
})
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(nullable = false, length = 100)
    private String brand;

    @Column(nullable = false, length = 20)
    private String unit = "PCS";

    @Column(length = 20)
    private String hsnCode;

    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal gstRate = BigDecimal.valueOf(5.00);

    @Column(nullable = false, unique = true, length = 64)
    private String manufacturerBarcode;

    @Column(nullable = false)
    private Integer minStockThreshold = 10;

    // Remembered defaults for faster repeat Stock-In when barcode lacks embedded dates
    @Column(precision = 12, scale = 2)
    private BigDecimal lastPurchasePrice = BigDecimal.ZERO;

    @Column(precision = 12, scale = 2)
    private BigDecimal lastSellingPrice = BigDecimal.ZERO;

    @Column(precision = 5, scale = 2)
    private BigDecimal lastDiscountPercent = BigDecimal.ZERO;

    private LocalDate lastMfgDate;
    private LocalDate lastExpiryDate;
    private Integer shelfLifeDays;

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Category getCategory() { return category; }
    public void setCategory(Category category) { this.category = category; }
    public String getBrand() { return brand; }
    public void setBrand(String brand) { this.brand = brand; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public String getHsnCode() { return hsnCode; }
    public void setHsnCode(String hsnCode) { this.hsnCode = hsnCode; }
    public BigDecimal getGstRate() { return gstRate; }
    public void setGstRate(BigDecimal gstRate) { this.gstRate = gstRate; }
    public String getManufacturerBarcode() { return manufacturerBarcode; }
    public void setManufacturerBarcode(String manufacturerBarcode) { this.manufacturerBarcode = manufacturerBarcode; }
    public Integer getMinStockThreshold() { return minStockThreshold; }
    public void setMinStockThreshold(Integer minStockThreshold) { this.minStockThreshold = minStockThreshold; }
    public BigDecimal getLastPurchasePrice() { return lastPurchasePrice; }
    public void setLastPurchasePrice(BigDecimal lastPurchasePrice) { this.lastPurchasePrice = lastPurchasePrice; }
    public BigDecimal getLastSellingPrice() { return lastSellingPrice; }
    public void setLastSellingPrice(BigDecimal lastSellingPrice) { this.lastSellingPrice = lastSellingPrice; }
    public BigDecimal getLastDiscountPercent() { return lastDiscountPercent; }
    public void setLastDiscountPercent(BigDecimal lastDiscountPercent) { this.lastDiscountPercent = lastDiscountPercent; }
    public LocalDate getLastMfgDate() { return lastMfgDate; }
    public void setLastMfgDate(LocalDate lastMfgDate) { this.lastMfgDate = lastMfgDate; }
    public LocalDate getLastExpiryDate() { return lastExpiryDate; }
    public void setLastExpiryDate(LocalDate lastExpiryDate) { this.lastExpiryDate = lastExpiryDate; }
    public Integer getShelfLifeDays() { return shelfLifeDays; }
    public void setShelfLifeDays(Integer shelfLifeDays) { this.shelfLifeDays = shelfLifeDays; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
