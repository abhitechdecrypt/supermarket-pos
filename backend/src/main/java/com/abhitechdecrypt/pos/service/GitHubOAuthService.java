package com.abhitechdecrypt.pos.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.abhitechdecrypt.pos.model.AppSetting;
import com.abhitechdecrypt.pos.model.Role;
import com.abhitechdecrypt.pos.model.User;
import com.abhitechdecrypt.pos.repository.AppSettingRepository;
import com.abhitechdecrypt.pos.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GitHubOAuthService {

    public static final String KEY_CLIENT_ID = "github.client_id";
    public static final String KEY_CLIENT_SECRET = "github.client_secret";
    public static final String KEY_ADMIN_USERNAMES = "github.admin_usernames";

    public record GitHubUserProfile(Long id, String login, String name, String email, String avatarUrl) {}

    private final UserRepository userRepository;
    private final AppSettingRepository appSettingRepository;
    private final PasswordEncoder passwordEncoder;
    private final RestClient restClient;
    private final Map<String, Instant> validStates = new ConcurrentHashMap<>();

    @Value("${app.github.client-id:}")
    private String envClientId;

    @Value("${app.github.client-secret:}")
    private String envClientSecret;

    @Value("${app.github.redirect-uri:http://localhost:8080/api/auth/github/callback}")
    private String redirectUri;

    @Value("${app.github.admin-usernames:}")
    private String envAdminUsernames;

    public GitHubOAuthService(UserRepository userRepository,
                              AppSettingRepository appSettingRepository,
                              PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.appSettingRepository = appSettingRepository;
        this.passwordEncoder = passwordEncoder;
        this.restClient = RestClient.create();
    }

    public String getEffectiveClientId() {
        if (envClientId != null && !envClientId.isBlank()) return envClientId.trim();
        return appSettingRepository.findById(KEY_CLIENT_ID)
                .map(AppSetting::getValue)
                .filter(v -> !v.isBlank())
                .orElse("");
    }

    public String getEffectiveClientSecret() {
        if (envClientSecret != null && !envClientSecret.isBlank()) return envClientSecret.trim();
        return appSettingRepository.findById(KEY_CLIENT_SECRET)
                .map(AppSetting::getValue)
                .filter(v -> !v.isBlank())
                .orElse("");
    }

    public String getEffectiveAdminUsernames() {
        return appSettingRepository.findById(KEY_ADMIN_USERNAMES)
                .map(AppSetting::getValue)
                .filter(v -> !v.isBlank())
                .orElse(envAdminUsernames != null ? envAdminUsernames : "");
    }

    public boolean isConfigured() {
        return !getEffectiveClientId().isBlank() && !getEffectiveClientSecret().isBlank();
    }

    public String getRedirectUri() {
        return redirectUri;
    }

    @Transactional
    public void saveConfiguration(String clientId, String clientSecret, String adminUsernames) {
        if (clientId == null || clientId.isBlank() || clientSecret == null || clientSecret.isBlank()) {
            throw new IllegalArgumentException("Both GitHub Client ID and Client Secret are required");
        }
        appSettingRepository.save(new AppSetting(KEY_CLIENT_ID, clientId.trim()));
        appSettingRepository.save(new AppSetting(KEY_CLIENT_SECRET, clientSecret.trim()));
        if (adminUsernames != null) {
            appSettingRepository.save(new AppSetting(KEY_ADMIN_USERNAMES, adminUsernames.trim()));
        }
    }

    public String createAuthorizationUrl() {
        String cid = getEffectiveClientId();
        if (cid.isBlank() || getEffectiveClientSecret().isBlank()) {
            throw new IllegalStateException("GitHub OAuth credentials are not configured");
        }
        cleanupExpiredStates();
        String state = UUID.randomUUID().toString();
        validStates.put(state, Instant.now().plusSeconds(600));

        return UriComponentsBuilder.fromHttpUrl("https://github.com/login/oauth/authorize")
                .queryParam("client_id", cid)
                .queryParam("redirect_uri", redirectUri)
                .queryParam("scope", "read:user user:email")
                .queryParam("state", state)
                .toUriString();
    }

    public String issueStateForTest() {
        String state = UUID.randomUUID().toString();
        validStates.put(state, Instant.now().plusSeconds(600));
        return state;
    }

    @Transactional
    public User authenticateWithCode(String code, String state) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("Missing GitHub authorization code");
        }
        Instant expiry = state != null ? validStates.remove(state) : null;
        if (expiry == null || expiry.isBefore(Instant.now())) {
            throw new IllegalArgumentException("Invalid or expired OAuth state");
        }

        String accessToken = fetchAccessToken(code);
        GitHubUserProfile profile = fetchGitHubProfile(accessToken);
        return upsertGitHubUser(profile);
    }

    @Transactional
    public User upsertGitHubUser(GitHubUserProfile profile) {
        Optional<User> existing = userRepository.findByGithubId(profile.id());
        User user = existing.orElseGet(User::new);

        if (user.getId() == null) {
            String baseUsername = "gh_" + profile.login().toLowerCase().replaceAll("[^a-z0-9_\\-]", "");
            String candidate = baseUsername;
            int suffix = 1;
            while (userRepository.existsByUsername(candidate)) {
                candidate = baseUsername + "_" + suffix++;
            }
            user.setUsername(candidate);
            user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
            user.setRole(resolveRoleForGitHubLogin(profile.login()));
            user.setActive(true);
        }

        user.setAuthProvider("GITHUB");
        user.setGithubId(profile.id());
        user.setGithubLogin(profile.login());
        user.setFullName(profile.name() != null && !profile.name().isBlank() ? profile.name() : profile.login());
        if (profile.avatarUrl() != null) user.setAvatarUrl(profile.avatarUrl());
        if (profile.email() != null) user.setEmail(profile.email());

        User saved = userRepository.save(user);
        if (!saved.isActive()) {
            throw new IllegalArgumentException("This user account has been disabled by an administrator");
        }
        return saved;
    }

    public String fetchAccessToken(String code) {
        JsonNode response = restClient.post()
                .uri("https://github.com/login/oauth/access_token")
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "client_id", getEffectiveClientId(),
                        "client_secret", getEffectiveClientSecret(),
                        "code", code,
                        "redirect_uri", redirectUri
                ))
                .retrieve()
                .body(JsonNode.class);

        if (response == null || !response.hasNonNull("access_token")) {
            String err = response != null && response.has("error_description")
                    ? response.get("error_description").asText()
                    : "Failed to exchange GitHub code for access token";
            throw new IllegalArgumentException(err);
        }
        return response.get("access_token").asText();
    }

    public GitHubUserProfile fetchGitHubProfile(String accessToken) {
        JsonNode userNode = restClient.get()
                .uri("https://api.github.com/user")
                .header("Authorization", "Bearer " + accessToken)
                .header("Accept", "application/vnd.github+json")
                .retrieve()
                .body(JsonNode.class);

        if (userNode == null || !userNode.hasNonNull("id")) {
            throw new IllegalArgumentException("Unable to load GitHub profile");
        }

        long id = userNode.get("id").asLong();
        String login = userNode.path("login").asText();
        String name = userNode.path("name").isNull() ? login : userNode.path("name").asText(login);
        String avatarUrl = userNode.path("avatar_url").asText(null);
        String email = userNode.path("email").isNull() ? null : userNode.path("email").asText(null);

        if (email == null) {
            try {
                JsonNode emailsNode = restClient.get()
                        .uri("https://api.github.com/user/emails")
                        .header("Authorization", "Bearer " + accessToken)
                        .header("Accept", "application/vnd.github+json")
                        .retrieve()
                        .body(JsonNode.class);
                if (emailsNode != null && emailsNode.isArray()) {
                    for (JsonNode e : emailsNode) {
                        if (e.path("primary").asBoolean(false)) {
                            email = e.path("email").asText(null);
                            break;
                        }
                    }
                }
            } catch (Exception ignored) {
                // Email scope optional
            }
        }
        return new GitHubUserProfile(id, login, name, email, avatarUrl);
    }

    private Role resolveRoleForGitHubLogin(String login) {
        String adminsRaw = getEffectiveAdminUsernames();
        if (!adminsRaw.isBlank()) {
            Set<String> admins = new HashSet<>();
            for (String item : adminsRaw.split(",")) {
                if (!item.isBlank()) admins.add(item.trim().toLowerCase());
            }
            if (admins.contains(login.toLowerCase())) {
                return Role.ADMIN;
            }
        }
        return Role.CASHIER;
    }

    private void cleanupExpiredStates() {
        Instant now = Instant.now();
        validStates.entrySet().removeIf(e -> e.getValue().isBefore(now));
    }
}
