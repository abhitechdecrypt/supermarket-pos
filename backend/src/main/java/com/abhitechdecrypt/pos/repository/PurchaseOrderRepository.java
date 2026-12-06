package com.abhitechdecrypt.pos.repository;

import com.abhitechdecrypt.pos.model.PurchaseOrder;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, Long> {
    List<PurchaseOrder> findAllByOrderByPurchaseDateDescIdDesc();
    List<PurchaseOrder> findBySupplierIdOrderByPurchaseDateDescIdDesc(Long supplierId);
}
