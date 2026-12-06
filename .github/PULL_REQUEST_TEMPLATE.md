## Summary
Describe the change (Dual-Barcode Stock-In, POS Billing, 3D UI, Security/Swagger, or CI/CD):

## Modules Touched
- [ ] Backend (Spring Boot / MySQL / Security / Swagger)
- [ ] Frontend (React / Vite / Three.js / Theme)
- [ ] Docker / CI-CD

## Pre-PR Verification Checklist
- [ ] Ran `.\scripts\ci-local.ps1` (Maven tests + TypeScript/Vite build + Secret scan + Docker Compose check)
- [ ] Verified **no confidential data** (`DB_PASSWORD`, `GITHUB_CLIENT_SECRET`, `JWT_SECRET`, `.env`) is included in the diff
- [ ] Checked Swagger UI (`/swagger-ui.html`) & theme toggle (Obsidian / Daylight) if UI or API changed
