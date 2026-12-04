# CaseMind Production Readiness & Deployment Guide

## 1. Environment Variables Required

Configure the following in your production hosting environment (Cloud Run / Node.js server):

- `GEMINI_API_KEY`: Google Gemini API key (server-side only; never expose in Vite frontend).
- `FIREBASE_PROJECT_ID`: Firebase project ID (e.g. `deep-advantage-l5v9p`).
- `GOOGLE_APPLICATION_CREDENTIALS`: Path to service-account JSON for local dev, or use Application Default Credentials (ADC) on Google Cloud.
- `ALLOWED_ORIGINS`: Comma-separated list of allowed frontend origins (e.g. `https://casemind.yourdomain.com`).
- `NODE_ENV=production`
- `PORT=3000`

## 2. Firebase Security Rules Deployment

Deploy both Firestore and Cloud Storage rules before serving production traffic:

```bash
firebase deploy --only firestore:rules,storage
```

- `firestore.rules`: Enforces email-verified Firebase Auth, organization-level isolation (`orgId`), role-based access (`ADMIN`, `MANAGER`, `AGENT`, `VIEWER`), and append-only `auditLogs`.
- `storage.rules`: Enforces private organization-scoped storage under `/orgs/{orgId}/knowledge/` and `/orgs/{orgId}/incidents/`, with file size and MIME type restrictions.

## 3. External Integrations Pending Configuration

- **Prometheus / OpenTelemetry / Datadog**: Currently marked as disconnected in the Telemetry UI. Connect your OTLP collector endpoint or webhook ingester to replace the baseline sample telemetry.
- **Firebase App Check**: Enable App Check in the Firebase Console (reCAPTCHA Enterprise) for production abuse protection.
- **MFA Enforcement**: Enable TOTP/SMS MFA in Firebase Authentication for `ADMIN` and `MANAGER` accounts.
- **Automated Firestore Backups**: Schedule daily Firestore exports to a GCS bucket via `gcloud firestore export` or Cloud Scheduler.
