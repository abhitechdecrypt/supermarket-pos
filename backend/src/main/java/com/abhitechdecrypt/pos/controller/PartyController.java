package com.abhitechdecrypt.pos.controller;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.model.Customer;
import com.abhitechdecrypt.pos.model.Supplier;
import com.abhitechdecrypt.pos.service.PartyService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Tag(name = "4. Customers & Suppliers Ledger", description = "Customer Dues/Credit & Supplier Payables Management")
public class PartyController {

    private final PartyService partyService;

    public PartyController(PartyService partyService) {
        this.partyService = partyService;
    }

    @GetMapping("/customers")
    public List<Customer> listCustomers() {
        return partyService.listCustomers();
    }

    @PostMapping("/customers")
    public Customer createCustomer(@Valid @RequestBody CustomerRequest req) {
        return partyService.saveCustomer(null, req);
    }

    @PutMapping("/customers/{id}")
    public Customer updateCustomer(@PathVariable Long id, @Valid @RequestBody CustomerRequest req) {
        return partyService.saveCustomer(id, req);
    }

    @GetMapping("/customers/{id}/details")
    public Map<String, Object> getCustomerDetails(@PathVariable Long id) {
        return partyService.getCustomerDetails(id);
    }

    @PostMapping("/customers/{id}/settle-due")
    public Customer settleCustomerDue(@PathVariable Long id,
                                      @Valid @RequestBody SettleLedgerRequest req,
                                      Authentication auth) {
        return partyService.settleCustomerDue(id, req, auth.getName());
    }

    @GetMapping("/suppliers")
    public List<Supplier> listSuppliers() {
        return partyService.listSuppliers();
    }

    @PostMapping("/suppliers")
    public Supplier createSupplier(@Valid @RequestBody SupplierRequest req) {
        return partyService.saveSupplier(null, req);
    }

    @PutMapping("/suppliers/{id}")
    public Supplier updateSupplier(@PathVariable Long id, @Valid @RequestBody SupplierRequest req) {
        return partyService.saveSupplier(id, req);
    }

    @GetMapping("/suppliers/{id}/details")
    public Map<String, Object> getSupplierDetails(@PathVariable Long id) {
        return partyService.getSupplierDetails(id);
    }

    @PostMapping("/suppliers/{id}/settle-payable")
    public Supplier settleSupplierPayable(@PathVariable Long id,
                                          @Valid @RequestBody SettleLedgerRequest req,
                                          Authentication auth) {
        return partyService.settleSupplierPayable(id, req, auth.getName());
    }
}
