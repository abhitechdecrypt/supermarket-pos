package com.abhitechdecrypt.pos.controller;

import com.abhitechdecrypt.pos.dto.PosDtos.*;
import com.abhitechdecrypt.pos.model.User;
import com.abhitechdecrypt.pos.repository.UserRepository;
import com.abhitechdecrypt.pos.security.JwtService;
import com.abhitechdecrypt.pos.service.GitHubOAuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@Tag(name = "1. Authentication & Users", description = "JWT Login, GitHub OAuth2, and Admin User Management")
public class AuthAndUserController {

    private final AuthenticationManager authenticationManager;
    private final UserDetailsService userDetailsService;
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final GitHubOAuthService gitHubOAuthService;

    @Value("${app.store.name}")
    private String storeName;
    @Value("${app.store.tagline}")
    private String storeTagline;
    @Value("${app.store.gstin}")
    private String storeGstin;
    @Value("${app.store.address}")
    private String storeAddress;
    @Value("${app.store.phone}")
    private String storePhone;
    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    public AuthAndUserController(AuthenticationManager authenticationManager,
                                 UserDetailsService userDetailsService,
                                 JwtService jwtService,
                                 UserRepository userRepository,
                                 PasswordEncoder passwordEncoder,
                                 GitHubOAuthService gitHubOAuthService) {
        this.authenticationManager = authenticationManager;
        this.userDetailsService = userDetailsService;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.gitHubOAuthService = gitHubOAuthService;
    }

    @GetMapping("/api/health")
    @SecurityRequirements
    @Operation(summary = "Health check (Public)")
    public Map<String, String> health() {
        return Map.of("status", "UP", "service", "Abhitechdecrypt Supermarket POS");
    }

    @GetMapping("/api/store-info")
    @SecurityRequirements
    @Operation(summary = "Store metadata & GSTIN (Public)")
    public Map<String, String> storeInfo() {
        return Map.of(
                "name", storeName,
                "tagline", storeTagline,
                "gstin", storeGstin,
                "address", storeAddress,
                "phone", storePhone
        );
    }

    @GetMapping("/api/auth/providers")
    @SecurityRequirements
    @Operation(summary = "Auth providers availability (Public)")
    public AuthProvidersResponse authProviders() {
        return new AuthProvidersResponse(
                gitHubOAuthService.isConfigured(),
                "/api/auth/github",
                gitHubOAuthService.getRedirectUri()
        );
    }

    @PostMapping("/api/auth/github/setup")
    @SecurityRequirements
    @Operation(summary = "One-time initial GitHub OAuth setup (Public when unconfigured)")
    public AuthProvidersResponse setupGitHubInitial(@Valid @RequestBody GitHubSetupRequest req) {
        if (gitHubOAuthService.isConfigured()) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "GitHub OAuth is already configured. Sign in as Admin to update it.");
        }
        gitHubOAuthService.saveConfiguration(req.clientId(), req.clientSecret(), req.adminUsernames());
        return authProviders();
    }

    @GetMapping("/api/users/github-config")
    public Map<String, Object> getGitHubConfigForAdmin() {
        String cid = gitHubOAuthService.getEffectiveClientId();
        return Map.of(
                "configured", gitHubOAuthService.isConfigured(),
                "clientId", cid,
                "adminUsernames", gitHubOAuthService.getEffectiveAdminUsernames(),
                "callbackUrl", gitHubOAuthService.getRedirectUri()
        );
    }

    @PutMapping("/api/users/github-config")
    public AuthProvidersResponse updateGitHubConfigForAdmin(@Valid @RequestBody GitHubSetupRequest req) {
        gitHubOAuthService.saveConfiguration(req.clientId(), req.clientSecret(), req.adminUsernames());
        return authProviders();
    }

    @PostMapping("/api/auth/login")
    @SecurityRequirements
    @Operation(summary = "Sign in with username/password to get JWT Bearer token (Public)")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(req.username().trim(), req.password()));
        User user = userRepository.findByUsername(req.username().trim())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return buildAuthResponse(user, null);
    }

    @GetMapping("/api/auth/github")
    @SecurityRequirements
    @Operation(summary = "Redirect to GitHub OAuth2 login (Public)")
    public void startGitHubOAuth(HttpServletResponse response) throws IOException {
        if (!gitHubOAuthService.isConfigured()) {
            response.sendRedirect(frontendUrl + "/#github_error=github_not_configured");
            return;
        }
        response.sendRedirect(gitHubOAuthService.createAuthorizationUrl());
    }

    @GetMapping("/api/auth/github/callback")
    @SecurityRequirements
    @Operation(summary = "GitHub OAuth2 callback handler (Public)")
    public void handleGitHubCallback(@RequestParam(required = false) String code,
                                     @RequestParam(required = false) String state,
                                     @RequestParam(required = false) String error,
                                     HttpServletResponse response) throws IOException {
        if (error != null && !error.isBlank()) {
            response.sendRedirect(frontendUrl + "/#github_error=" + UriUtils.encode(error, StandardCharsets.UTF_8));
            return;
        }
        try {
            User user = gitHubOAuthService.authenticateWithCode(code, state);
            UserDetails details = userDetailsService.loadUserByUsername(user.getUsername());
            String token = jwtService.generateToken(details, user.getRole().name());
            response.sendRedirect(frontendUrl + "/#github_token=" + UriUtils.encode(token, StandardCharsets.UTF_8));
        } catch (Exception ex) {
            String msg = UriUtils.encode(ex.getMessage() != null ? ex.getMessage() : "GitHub login failed",
                    StandardCharsets.UTF_8);
            response.sendRedirect(frontendUrl + "/#github_error=" + msg);
        }
    }

    @GetMapping("/api/auth/me")
    public AuthResponse me(Authentication authentication,
                           @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = userRepository.findByUsername(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        String existingToken = authHeader != null && authHeader.startsWith("Bearer ")
                ? authHeader.substring(7)
                : null;
        return buildAuthResponse(user, existingToken);
    }

    @GetMapping("/api/users")
    public List<UserDto> listUsers() {
        return userRepository.findAll().stream().map(this::toUserDto).toList();
    }

    @PostMapping("/api/users")
    public UserDto createUser(@Valid @RequestBody CreateUserRequest req) {
        if (userRepository.existsByUsername(req.username().trim())) {
            throw new IllegalArgumentException("Username already exists");
        }
        User u = new User();
        u.setUsername(req.username().trim());
        u.setFullName(req.fullName().trim());
        u.setPasswordHash(passwordEncoder.encode(req.password()));
        u.setRole(req.role());
        u.setActive(true);
        u.setAuthProvider("LOCAL");
        return toUserDto(userRepository.save(u));
    }

    @PatchMapping("/api/users/{id}/toggle")
    public UserDto toggleUser(@PathVariable Long id) {
        User u = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        u.setActive(!u.isActive());
        return toUserDto(userRepository.save(u));
    }

    private AuthResponse buildAuthResponse(User user, String tokenOverride) {
        UserDetails details = userDetailsService.loadUserByUsername(user.getUsername());
        String token = tokenOverride != null ? tokenOverride : jwtService.generateToken(details, user.getRole().name());
        return new AuthResponse(
                token,
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.getRole(),
                user.getAuthProvider(),
                user.getAvatarUrl(),
                user.getGithubLogin()
        );
    }

    private UserDto toUserDto(User u) {
        return new UserDto(
                u.getId(),
                u.getUsername(),
                u.getFullName(),
                u.getRole(),
                u.isActive(),
                u.getAuthProvider(),
                u.getAvatarUrl(),
                u.getGithubLogin(),
                u.getCreatedAt() != null ? u.getCreatedAt().toString() : null
        );
    }
}
