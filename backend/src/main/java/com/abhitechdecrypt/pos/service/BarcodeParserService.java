package com.abhitechdecrypt.pos.service;

import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class BarcodeParserService {

    public record ParsedManufacturerBarcode(
            String extractedBarcode,
            boolean datesEmbedded,
            LocalDate mfgDate,
            LocalDate expiryDate,
            String batchNumber
    ) {}

    private static final Pattern GS1_GTIN = Pattern.compile("\\(01\\)(\\d{8,14})");
    private static final Pattern GS1_MFG = Pattern.compile("\\(11\\)(\\d{6})");
    private static final Pattern GS1_EXP = Pattern.compile("\\(17\\)(\\d{6})");
    private static final Pattern GS1_LOT = Pattern.compile("\\(10\\)([A-Za-z0-9\\-_]+)");
    private static final DateTimeFormatter YYMMDD = DateTimeFormatter.ofPattern("yyMMdd");

    /**
     * Parses a scanned manufacturer barcode.
     * Supports:
     * 1. Standard 1D EAN-13 / UPC / Code128 (e.g. "8901058852424")
     * 2. GS1-128 with Application Identifiers: "(01)08901058852424(11)261101(17)271101(10)LOT42"
     * 3. Pipe-delimited 2D QR payload: "CODE:8901058852424|MFG:2026-11-01|EXP:2027-11-01|BATCH:LOT42"
     */
    public ParsedManufacturerBarcode parseManufacturerScan(String rawScan) {
        if (rawScan == null) {
            return new ParsedManufacturerBarcode("", false, null, null, null);
        }
        String trimmed = rawScan.trim();

        // Format 3: Pipe/semicolon delimited QR format
        if (trimmed.contains("CODE:") || trimmed.contains("EXP:") || trimmed.contains("MFG:")) {
            String code = trimmed;
            LocalDate mfg = null;
            LocalDate exp = null;
            String batch = null;
            for (String token : trimmed.split("[|;]")) {
                String[] kv = token.split(":", 2);
                if (kv.length != 2) continue;
                String k = kv[0].trim().toUpperCase();
                String v = kv[1].trim();
                switch (k) {
                    case "CODE", "BARCODE", "GTIN" -> code = v;
                    case "MFG" -> mfg = tryParseIsoDate(v);
                    case "EXP" -> exp = tryParseIsoDate(v);
                    case "BATCH", "LOT" -> batch = v;
                }
            }
            return new ParsedManufacturerBarcode(code, mfg != null || exp != null, mfg, exp, batch);
        }

        // Format 2: GS1-128 with parentheses (01)...(11)...(17)...(10)...
        Matcher gtinM = GS1_GTIN.matcher(trimmed);
        if (gtinM.find()) {
            String gtin = gtinM.group(1);
            // Strip leading 0 if 14-digit GTIN represents a 13-digit EAN-13
            if (gtin.length() == 14 && gtin.startsWith("0")) {
                gtin = gtin.substring(1);
            }
            LocalDate mfg = extractGs1Date(GS1_MFG.matcher(trimmed));
            LocalDate exp = extractGs1Date(GS1_EXP.matcher(trimmed));
            Matcher lotM = GS1_LOT.matcher(trimmed);
            String batch = lotM.find() ? lotM.group(1) : null;
            return new ParsedManufacturerBarcode(gtin, mfg != null || exp != null, mfg, exp, batch);
        }

        // Format 1: Plain barcode
        return new ParsedManufacturerBarcode(trimmed, false, null, null, null);
    }

    private LocalDate extractGs1Date(Matcher matcher) {
        if (!matcher.find()) return null;
        try {
            return LocalDate.parse(matcher.group(1), YYMMDD);
        } catch (Exception e) {
            return null;
        }
    }

    private LocalDate tryParseIsoDate(String value) {
        try {
            return LocalDate.parse(value);
        } catch (Exception e) {
            return null;
        }
    }
}
