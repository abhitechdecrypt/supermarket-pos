package com.abhitechdecrypt.pos.controller;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.service.BillingService;
import com.abhitechdecrypt.pos.service.InventoryService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@Tag(name = "3. POS Billing & Store Barcode Checkout", description = "Scan Store Labels (ADM...), GST Invoicing, and Sale History")
public class PosController {

    private final InventoryService inventoryService;
    private final BillingService billingService;

    public PosController(InventoryService inventoryService, BillingService billingService) {
        this.inventoryService = inventoryService;
        this.billingService = billingService;
    }

    @GetMapping("/scan/store")
    public StoreScanResponse scanStoreLabel(@RequestParam String code) {
        return inventoryService.scanStoreBarcodeForPos(code);
    }

    @PostMapping("/sales")
    public SaleDto createSale(@Valid @RequestBody SaleRequest req, Authentication auth) {
        return billingService.createSale(req, auth.getName());
    }

    @GetMapping("/sales")
    public List<SaleDto> listSales() {
        return billingService.listSales();
    }

    @GetMapping("/sales/{id}")
    public SaleDto getSale(@PathVariable Long id) {
        return billingService.getSale(id);
    }
}
