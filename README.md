# Abhitechdecrypt Supermarket — 3D Abhitechdecrypt Supermarket — Dual-Barcode Billing & Inventory Software

A full-stack **Spring Boot 3 + MySQL 8 + React (Vite + TypeScript + Tailwind + Three.js)** retail POS and dual-barcode inventory platform covering Modules 1 through 10 of the Abhitechdecrypt Retail Systems specification.

## Architecture
- **Backend (`backend/`)**: Java 21, Spring Boot 3.4.2, Spring Data JPA, Spring Security + JWT (`ADMIN` & `CASHIER` roles), MySQL 8 (`abhitechdecrypt_supermarket` auto-created on startup), plus an `h2` profile for zero-config automated tests / local demos.
- **Frontend (`frontend/`)**: React 18, Vite 5, TypeScript, Tailwind CSS, Three.js (`@react-three/fiber` + `@react-three/drei`), Framer Motion, JsBarcode (Code128 thermal labels), and Web Audio API scanner feedback.

## Dual-Barcode Workflow
1. **Stock-In (Receiving Goods)**: Scan the manufacturer barcode (`EAN-13`, `GS1-128`, or 2D QR). GS1-128 dates `(11)`/`(17)` are parsed automatically; otherwise, the system remembers the product's last Mfg/Expiry dates and prices. Submitting Stock-In generates a unique store label barcode (`ADM...`) and opens the **Thermal Label Studio (50mm × 30mm)** with reprint tracking.
2. **POS Checkout (Stock-Out)**: Cashier scans the store label (`ADM...`) at the POS counter. The exact batch's selling price, discount, and GST (`CGST` + `SGST`) are applied, stock is reduced atomically on that batch, and an **80mm Thermal GST Receipt** is generated.

## Running with MySQL 8
Set your MySQL credentials and start the backend:
```powershell
cd backend
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
mvn spring-boot:run
```

Or run with the in-memory MySQL-compatible H2 profile for instant evaluation:
```powershell
cd backend
mvn spring-boot:run "-Dspring-boot.run.profiles=h2"
```

Start the React + Vite frontend:
```powershell
cd frontend
npm.cmd run dev
```

Open `http://localhost:5173`.

## Swagger / OpenAPI Documentation (JWT Secured)
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI Spec JSON: `http://localhost:8080/v3/api-docs`
- Click **Authorize** in Swagger UI and paste the JWT returned by `POST /api/auth/login` to test protected endpoints.

## Running Both Apps with Docker Compose
```powershell
docker compose up --build -d
```
- Frontend (Nginx + Vite production build): `http://localhost:5173`
- Backend API & Swagger UI: `http://localhost:8080/swagger-ui.html`
- MySQL 8 Container: `localhost:3307` (internal network `mysql:3306`)

## CI/CD & Local Automation Scripts
- **One-Command Local Runner** (loads Windows User env vars automatically):
  ```powershell
  .\scripts\dev-local.cmd -Mode mysql   # or -Mode h2
  ```
- **Local Pre-PR CI Gate** (secret scan + `mvn test` + `npm run build` + `docker compose config`):
  ```powershell
  .\scripts\ci-local.cmd
  ```
- **GitHub Actions Workflows**:
  - `.github/workflows/pr-ci.yml`: Runs on every Pull Request to `main`/`develop` (Maven tests + MySQL service, Vite build, secret scan, Docker image builds).
  - `.github/workflows/cd-release.yml`: Publishes multi-stage Backend & Frontend Docker images to GitHub Container Registry (`ghcr.io`) on merges to `main` or `v*.*.*` tags (`docker-compose.prod.yml`).

## GitHub OAuth2 Authentication (Optional Setup)
1. Create an OAuth App at **GitHub → Settings → Developer settings → OAuth Apps**.
2. Set **Authorization callback URL** to `http://localhost:8080/api/auth/github/callback`.
3. Export your credentials before starting Spring Boot:
   ```powershell
   $env:GITHUB_CLIENT_ID="your_client_id"
   $env:GITHUB_CLIENT_SECRET="your_client_secret"
   # Optional comma-separated GitHub usernames to grant ADMIN role:
   $env:GITHUB_ADMIN_USERNAMES="your_github_username"
   ```

## Theme Switcher
- Use the animated **Obsidian / Daylight** theme toggle in the top header or login screen to switch both the UI and all 3D WebGL scenes between Dark and Light modes.

## Demo Credentials
- **Admin**: `admin` / `admin123` (Full access: Masters, Stock-In, POS, Reports, Users, JSON Backup)
- **Cashier**: `cashier` / `cashier123` (POS Counter, Stock-In & Label Printing, Customer Lookup, Training SOP)
