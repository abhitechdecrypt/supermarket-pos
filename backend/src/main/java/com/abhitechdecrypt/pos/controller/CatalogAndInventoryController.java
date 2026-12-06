package com.abhitechdecrypt.pos.controller;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.model.Category;
import com.abhitechdecrypt.pos.model.PurchaseOrder;
import com.abhitechdecrypt.pos.service.InventoryService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Tag(name = "2. Catalog, Stock-In & Dual-Barcode Labels", description = "Categories, Products, Manufacturer Barcode Scan, Stock-In, and Label Printing")
public class CatalogAndInventoryController {

    private final InventoryService inventoryService;

    public CatalogAndInventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @GetMapping("/categories")
    public List<Category> listCategories() {
        return inventoryService.listCategories();
    }

    @PostMapping("/categories")
    public Category createCategory(@Valid @RequestBody CategoryRequest req) {
        return inventoryService.saveCategory(null, req);
    }

    @PutMapping("/categories/{id}")
    public Category updateCategory(@PathVariable Long id, @Valid @RequestBody CategoryRequest req) {
        return inventoryService.saveCategory(id, req);
    }

    @GetMapping("/products")
    public List<ProductDto> listProducts() {
        return inventoryService.listProducts();
    }

    @PostMapping("/products")
    public ProductDto createProduct(@Valid @RequestBody ProductRequest req) {
        return inventoryService.saveProduct(null, req);
    }

    @PutMapping("/products/{id}")
    public ProductDto updateProduct(@PathVariable Long id, @Valid @RequestBody ProductRequest req) {
        return inventoryService.saveProduct(id, req);
    }

    @GetMapping("/scan/manufacturer")
    public ManufacturerScanResponse scanManufacturer(@RequestParam String code) {
        return inventoryService.scanManufacturerBarcode(code);
    }

    @PostMapping("/stock-in")
    public List<StockBatchDto> receiveStockIn(@Valid @RequestBody StockInRequest req, Authentication auth) {
        return inventoryService.receiveStockIn(req, auth.getName());
    }

    @GetMapping("/batches")
    public List<StockBatchDto> listBatches() {
        return inventoryService.listBatches();
    }

    @PostMapping("/batches/{id}/print-label")
    public StockBatchDto markLabelPrinted(@PathVariable Long id, @RequestBody(required = false) Map<String, Integer> body) {
        int copies = body != null && body.get("copies") != null ? body.get("copies") : 1;
        return inventoryService.markLabelPrinted(id, copies);
    }

    @PatchMapping("/batches/{id}/adjust")
    public StockBatchDto adjustBatch(@PathVariable Long id, @RequestBody Map<String, Integer> body) {
        Integer qty = body.get("remainingQuantity");
        if (qty == null) throw new IllegalArgumentException("remainingQuantity is required");
        return inventoryService.adjustBatchStock(id, qty);
    }

    @GetMapping("/purchases")
    public List<PurchaseOrder> listPurchaseOrders() {
        return inventoryService.listPurchaseOrders();
    }
}
