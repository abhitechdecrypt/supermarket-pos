package com.abhitechdecrypt.pos.repository;

import com.abhitechdecrypt.pos.model.Sale;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface SaleRepository extends JpaRepository<Sale, Long> {
    Optional<Sale> findByInvoiceNumber(String invoiceNumber);
    List<Sale> findAllByOrderBySaleDateTimeDesc();
    List<Sale> findByCustomerIdOrderBySaleDateTimeDesc(Long customerId);
    List<Sale> findBySaleDateTimeBetweenOrderBySaleDateTimeDesc(LocalDateTime start, LocalDateTime end);
}
