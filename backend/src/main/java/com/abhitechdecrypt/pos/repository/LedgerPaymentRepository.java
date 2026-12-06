package com.abhitechdecrypt.pos.repository;

import com.abhitechdecrypt.pos.model.LedgerPayment;
import com.abhitechdecrypt.pos.model.PartyType;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LedgerPaymentRepository extends JpaRepository<LedgerPayment, Long> {
    List<LedgerPayment> findByPartyTypeAndPartyIdOrderByPaymentDateDesc(PartyType partyType, Long partyId);
}
