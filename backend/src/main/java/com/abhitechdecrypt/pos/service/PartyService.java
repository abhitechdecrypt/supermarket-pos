package com.abhitechdecrypt.pos.service;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.model.*;
import com.abhitechdecrypt.pos.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
public class PartyService {

    private final CustomerRepository customerRepository;
    private final SupplierRepository supplierRepository;
    private final SaleRepository saleRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final LedgerPaymentRepository ledgerPaymentRepository;

    public PartyService(CustomerRepository customerRepository,
                        SupplierRepository supplierRepository,
                        SaleRepository saleRepository,
                        PurchaseOrderRepository purchaseOrderRepository,
                        LedgerPaymentRepository ledgerPaymentRepository) {
        this.customerRepository = customerRepository;
        this.supplierRepository = supplierRepository;
        this.saleRepository = saleRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.ledgerPaymentRepository = ledgerPaymentRepository;
    }

    public List<Customer> listCustomers() {
        return customerRepository.findAll();
    }

    public Customer saveCustomer(Long id, CustomerRequest req) {
        Customer c = id != null
                ? customerRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Customer not found"))
                : new Customer();
        customerRepository.findByPhone(req.phone().trim()).ifPresent(existing -> {
            if (id == null || !existing.getId().equals(id)) {
                throw new IllegalArgumentException("Phone number already registered for " + existing.getName());
            }
        });
        c.setName(req.name().trim());
        c.setPhone(req.phone().trim());
        c.setEmail(req.email());
        c.setAddress(req.address());
        c.setGstin(req.gstin());
        return customerRepository.save(c);
    }

    public Map<String, Object> getCustomerDetails(Long id) {
        Customer c = customerRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Customer not found"));
        List<SaleDto> purchases = saleRepository.findByCustomerIdOrderBySaleDateTimeDesc(id).stream()
                .map(PosMapper::toSaleDto)
                .toList();
        List<LedgerPayment> payments = ledgerPaymentRepository
                .findByPartyTypeAndPartyIdOrderByPaymentDateDesc(PartyType.CUSTOMER_DUE, id);
        return Map.of("customer", c, "purchases", purchases, "payments", payments);
    }

    @Transactional
    public Customer settleCustomerDue(Long customerId, SettleLedgerRequest req, String username) {
        if (req.amount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Payment amount must be positive");
        }
        Customer c = customerRepository.findById(customerId)
                .orElseThrow(() -> new IllegalArgumentException("Customer not found"));
        BigDecimal applied = req.amount().min(c.getCreditBalance());
        c.setCreditBalance(c.getCreditBalance().subtract(applied));
        customerRepository.save(c);

        LedgerPayment lp = new LedgerPayment();
        lp.setPartyType(PartyType.CUSTOMER_DUE);
        lp.setPartyId(c.getId());
        lp.setPartyName(c.getName());
        lp.setAmount(applied);
        lp.setPaymentMode(req.paymentMode());
        lp.setReferenceNo(req.referenceNo());
        lp.setNotes(req.notes());
        lp.setRecordedBy(username);
        lp.setPaymentDate(LocalDateTime.now());
        ledgerPaymentRepository.save(lp);

        return c;
    }

    public List<Supplier> listSuppliers() {
        return supplierRepository.findAll();
    }

    public Supplier saveSupplier(Long id, SupplierRequest req) {
        Supplier s = id != null
                ? supplierRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Supplier not found"))
                : new Supplier();
        s.setName(req.name().trim());
        s.setContactPerson(req.contactPerson());
        s.setPhone(req.phone().trim());
        s.setEmail(req.email());
        s.setGstin(req.gstin());
        s.setAddress(req.address());
        return supplierRepository.save(s);
    }

    public Map<String, Object> getSupplierDetails(Long id) {
        Supplier s = supplierRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Supplier not found"));
        List<PurchaseOrder> purchases = purchaseOrderRepository.findBySupplierIdOrderByPurchaseDateDescIdDesc(id);
        List<LedgerPayment> payments = ledgerPaymentRepository
                .findByPartyTypeAndPartyIdOrderByPaymentDateDesc(PartyType.SUPPLIER_PAYABLE, id);
        return Map.of("supplier", s, "purchases", purchases, "payments", payments);
    }

    @Transactional
    public Supplier settleSupplierPayable(Long supplierId, SettleLedgerRequest req, String username) {
        if (req.amount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Payment amount must be positive");
        }
        Supplier s = supplierRepository.findById(supplierId)
                .orElseThrow(() -> new IllegalArgumentException("Supplier not found"));
        BigDecimal applied = req.amount().min(s.getTotalPayable());
        s.setTotalPayable(s.getTotalPayable().subtract(applied));
        supplierRepository.save(s);

        // Apply settlement across open POs FIFO
        BigDecimal remainingToAllocate = applied;
        List<PurchaseOrder> orders = purchaseOrderRepository.findBySupplierIdOrderByPurchaseDateDescIdDesc(supplierId);
        for (int i = orders.size() - 1; i >= 0 && remainingToAllocate.compareTo(BigDecimal.ZERO) > 0; i--) {
            PurchaseOrder po = orders.get(i);
            if (po.getDueAmount().compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal pay = remainingToAllocate.min(po.getDueAmount());
                po.setPaidAmount(po.getPaidAmount().add(pay));
                po.setDueAmount(po.getDueAmount().subtract(pay));
                po.setPaymentStatus(po.getDueAmount().compareTo(BigDecimal.ZERO) == 0 ? PaymentStatus.PAID : PaymentStatus.PARTIAL);
                purchaseOrderRepository.save(po);
                remainingToAllocate = remainingToAllocate.subtract(pay);
            }
        }

        LedgerPayment lp = new LedgerPayment();
        lp.setPartyType(PartyType.SUPPLIER_PAYABLE);
        lp.setPartyId(s.getId());
        lp.setPartyName(s.getName());
        lp.setAmount(applied);
        lp.setPaymentMode(req.paymentMode());
        lp.setReferenceNo(req.referenceNo());
        lp.setNotes(req.notes());
        lp.setRecordedBy(username);
        lp.setPaymentDate(LocalDateTime.now());
        ledgerPaymentRepository.save(lp);

        return s;
    }
}
