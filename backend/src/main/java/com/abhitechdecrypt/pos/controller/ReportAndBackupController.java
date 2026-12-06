package com.abhitechdecrypt.pos.controller;

import com.abhitechdecrypt.pos.service.ReportService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Tag(name = "5. Dashboard, Reports & Backup", description = "Live Store KPIs, GST/Profit/Stock/Expiry Reports, and Admin JSON Backup")
public class ReportAndBackupController {

    private final ReportService reportService;

    public ReportAndBackupController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {
        return reportService.getDashboardSummary();
    }

    @GetMapping("/reports/full")
    public Map<String, Object> fullReports(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return reportService.getFullReports(from, to);
    }

    @GetMapping("/backup/export")
    public ResponseEntity<Map<String, Object>> exportBackup() {
        String filename = "abhitechdecrypt-pos-backup-" + LocalDate.now() + ".json";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(reportService.exportFullBackupSnapshot());
    }
}
