package com.abhitechdecrypt.pos.repository;

import com.abhitechdecrypt.pos.model.AppSetting;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppSettingRepository extends JpaRepository<AppSetting, String> {
}
