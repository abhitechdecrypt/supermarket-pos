package com.abhitechdecrypt.pos.repository;

import com.abhitechdecrypt.pos.model.StockBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface StockBatchRepository extends JpaRepository<StockBatch, Long> {
    Optional<StockBatch> findByStoreBarcode(String storeBarcode);
    List<StockBatch> findByProductIdOrderByStockInDateDescIdDesc(Long productId);
    List<StockBatch> findByProductIdAndRemainingQuantityGreaterThanOrderByExpiryDateAscIdAsc(Long productId, Integer qty);
    List<StockBatch> findAllByOrderByStockInDateDescIdDesc();
    List<StockBatch> findByRemainingQuantityGreaterThanAndExpiryDateLessThanEqual(Integer qty, LocalDate date);
    List<StockBatch> findByRemainingQuantityGreaterThanAndExpiryDateBetween(Integer qty, LocalDate start, LocalDate end);
}
