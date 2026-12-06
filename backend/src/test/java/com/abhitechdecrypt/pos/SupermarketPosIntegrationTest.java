package com.abhitechdecrypt.pos;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.abhitechdecrypt.pos.service.GitHubOAuthService;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class SupermarketPosIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoSpyBean
    private GitHubOAuthService gitHubOAuthService;

    private String loginAs(String username, String password) throws Exception {
        String body = objectMapper.writeValueAsString(java.util.Map.of("username", username, "password", password));
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();
        JsonNode node = objectMapper.readTree(res.getResponse().getContentAsString());
        return node.get("token").asText();
    }

    @Test
    void testRoleBasedSecurityAdminVsCashier() throws Exception {
        String cashierToken = loginAs("cashier", "cashier123");
        String adminToken = loginAs("admin", "admin123");

        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").isNotEmpty());

        mockMvc.perform(get("/api/backup/export")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.application").value("Abhitechdecrypt Supermarket POS v1.0"));
    }

    @Test
    void testDualBarcodeWorkflowEndToEnd() throws Exception {
        String adminToken = loginAs("admin", "admin123");
        String cashierToken = loginAs("cashier", "cashier123");

        // 1. Scan GS1-128 manufacturer barcode with embedded Mfg & Expiry dates for Tata Tea Gold (8901058852424)
        String gs1Code = "(01)08901058852424(11)261101(17)271101(10)GS1LOT99";
        MvcResult scanRes = mockMvc.perform(get("/api/scan/manufacturer")
                        .param("code", gs1Code)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.found").value(true))
                .andExpect(jsonPath("$.datesEmbeddedInBarcode").value(true))
                .andExpect(jsonPath("$.parsedMfgDate").value("2026-11-01"))
                .andExpect(jsonPath("$.parsedExpiryDate").value("2027-11-01"))
                .andExpect(jsonPath("$.parsedBatchNumber").value("GS1LOT99"))
                .andReturn();

        JsonNode scanNode = objectMapper.readTree(scanRes.getResponse().getContentAsString());
        long productId = scanNode.get("product").get("id").asLong();

        // 2. Receive Stock-In -> creates unique Store Barcode (ADM...) and updates remembered prices
        String stockInPayload = """
                {
                  "supplierId": 1,
                  "supplierInvoiceNo": "INV-TEST-99",
                  "paidAmount": 2400.00,
                  "items": [
                    {
                      "productId": %d,
                      "manufacturerBarcodeScanned": "%s",
                      "batchNumber": "GS1LOT99",
                      "mfgDate": "2026-11-01",
                      "expiryDate": "2027-11-01",
                      "purchasePrice": 240.00,
                      "sellingPrice": 300.00,
                      "discountPercent": 10.00,
                      "quantity": 10
                    }
                  ]
                }
                """.formatted(productId, gs1Code);

        MvcResult stockInRes = mockMvc.perform(post("/api/stock-in")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stockInPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].storeBarcode").isNotEmpty())
                .andExpect(jsonPath("$[0].netSellingPrice").value(270.00))
                .andReturn();

        JsonNode batchNode = objectMapper.readTree(stockInRes.getResponse().getContentAsString()).get(0);
        long batchId = batchNode.get("id").asLong();
        String storeBarcode = batchNode.get("storeBarcode").asText();
        assertThat(storeBarcode).startsWith("ADM");

        // 3. Re-scan plain manufacturer barcode -> remembered sellingPrice (300) should persist!
        mockMvc.perform(get("/api/scan/manufacturer")
                        .param("code", "8901058852424")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.datesEmbeddedInBarcode").value(false))
                .andExpect(jsonPath("$.product.lastSellingPrice").value(300.00));

        // 4. Print store label -> increments print count
        mockMvc.perform(post("/api/batches/" + batchId + "/print-label")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"copies\": 10}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.labelPrintedCount").value(10));

        // 5. Cashier scans Store Label Barcode at POS
        mockMvc.perform(get("/api/scan/store")
                        .param("code", storeBarcode)
                        .header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.found").value(true))
                .andExpect(jsonPath("$.matchType").value("STORE_LABEL"))
                .andExpect(jsonPath("$.batch.id").value(batchId));

        // 6. Complete POS Sale for 2 units -> Grand Total = 2 * 270 = 540.00, remaining qty drops from 10 to 8
        String salePayload = """
                {
                  "customerId": 1,
                  "paymentMode": "UPI",
                  "amountPaid": 540.00,
                  "items": [
                    { "stockBatchId": %d, "quantity": 2 }
                  ]
                }
                """.formatted(batchId);

        mockMvc.perform(post("/api/sales")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(salePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.grandTotal").value(540.00))
                .andExpect(jsonPath("$.items[0].storeBarcode").value(storeBarcode));

        // Verify batch remaining quantity is now 8
        mockMvc.perform(get("/api/scan/store")
                        .param("code", storeBarcode)
                        .header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.batch.remainingQuantity").value(8));
    }

    @Test
    void testGitHubOAuthFlowAndMeEndpoint() throws Exception {
        mockMvc.perform(get("/api/auth/providers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.githubAuthUrl").value("/api/auth/github"))
                .andExpect(jsonPath("$.callbackUrl").isNotEmpty());

        // /api/auth/me requires JWT
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isForbidden());

        // 1. Setup GitHub OAuth credentials cleanly when initially unconfigured -> verify /api/auth/github redirects 302 to github.com
        mockMvc.perform(post("/api/auth/github/setup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientId\":\"test_gh_client_id\",\"clientSecret\":\"test_gh_secret\",\"adminUsernames\":\"octocat\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.githubConfigured").value(true));

        // Second unauthenticated setup attempt must be rejected
        mockMvc.perform(post("/api/auth/github/setup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientId\":\"evil\",\"clientSecret\":\"evil\"}"))
                .andExpect(status().isForbidden());

        MvcResult githubStartRes = mockMvc.perform(get("/api/auth/github"))
                .andExpect(status().is3xxRedirection())
                .andReturn();
        assertThat(githubStartRes.getResponse().getRedirectedUrl())
                .startsWith("https://github.com/login/oauth/authorize")
                .contains("client_id=test_gh_client_id");

        String state = gitHubOAuthService.issueStateForTest();
        Mockito.doReturn("mock-oauth-access-token").when(gitHubOAuthService).fetchAccessToken("test-code-123");
        Mockito.doReturn(new GitHubOAuthService.GitHubUserProfile(
                        991234L,
                        "octocat",
                        "The Octocat",
                        "octocat@github.com",
                        "https://avatars.githubusercontent.com/u/583231?v=4"
                ))
                .when(gitHubOAuthService).fetchGitHubProfile("mock-oauth-access-token");

        MvcResult callbackResult = mockMvc.perform(get("/api/auth/github/callback")
                        .param("code", "test-code-123")
                        .param("state", state))
                .andExpect(status().is3xxRedirection())
                .andReturn();

        String redirectedUrl = callbackResult.getResponse().getRedirectedUrl();
        assertThat(redirectedUrl).contains("#github_token=");
        String jwt = redirectedUrl.substring(redirectedUrl.indexOf("#github_token=") + "#github_token=".length());

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("gh_octocat"))
                .andExpect(jsonPath("$.fullName").value("The Octocat"))
                .andExpect(jsonPath("$.authProvider").value("GITHUB"))
                .andExpect(jsonPath("$.githubLogin").value("octocat"))
                .andExpect(jsonPath("$.avatarUrl").value("https://avatars.githubusercontent.com/u/583231?v=4"));
    }

    @Test
    void testSwaggerOpenApiWithBearerSecurity() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openapi").exists())
                .andExpect(jsonPath("$.components.securitySchemes.bearerAuth.type").value("http"))
                .andExpect(jsonPath("$.components.securitySchemes.bearerAuth.scheme").value("bearer"))
                .andExpect(jsonPath("$.security[0].bearerAuth").isArray());

        mockMvc.perform(get("/swagger-ui/index.html"))
                .andExpect(status().isOk());

        // Protected endpoints remain locked without JWT
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isForbidden());
    }
}
