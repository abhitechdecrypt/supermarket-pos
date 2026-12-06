package com.abhitechdecrypt.pos.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeIn;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Contact;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.context.annotation.Configuration;

@Configuration
@OpenAPIDefinition(
        info = @Info(
                title = "Abhitechdecrypt Supermarket POS & Dual-Barcode Inventory API",
                version = "1.0.0",
                description = "REST API for Dual-Barcode Stock-In, Thermal Label Generation, Fast POS GST Billing, Inventory Tracking, Customers/Suppliers Ledgers, Reports, and GitHub/JWT Authentication.",
                contact = @Contact(name = "Abhitechdecrypt Retail Systems")
        ),
        security = @SecurityRequirement(name = "bearerAuth")
)
@SecurityScheme(
        name = "bearerAuth",
        description = "Paste your JWT token obtained from POST /api/auth/login or GitHub OAuth",
        scheme = "bearer",
        type = SecuritySchemeType.HTTP,
        bearerFormat = "JWT",
        in = SecuritySchemeIn.HEADER
)
public class OpenApiConfig {
}
