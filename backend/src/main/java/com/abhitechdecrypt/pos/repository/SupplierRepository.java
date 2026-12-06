package com.abhitechdecrypt.pos.repository;

import com.abhitechdecrypt.pos.model.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplierRepository extends JpaRepository<Supplier, Long> {
}
