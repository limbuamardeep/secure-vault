# Secure Vault

A full-stack password manager with a Next.js frontend and a Flask backend. Users can register, log in with JWT authentication, and protect their vault data with a per-user encryption key.

## Screenshots

| Sign in | Create account |
|---------|---------------|
| ![Secure Vault sign-in screen](screenshots/sign-in.png) | ![Secure Vault create-account screen](screenshots/sign-up.png) |

> **Status:** Authentication, password recovery, password changes, per-user key wrapping, JWT-protected password-entry CRUD, URL phishing screening, and role-protected admin endpoints are implemented.

## Features implemented so far

- Application factory (`create_app`) with environment-based configuration
- User model with a unique email constraint
- Password-entry model with a one-to-many relationship to users (cascade delete)
- Signup, login, current-user and logout endpoints
- Password change and recovery-key password reset endpoints
- Password hashing with Werkzeug
- JWT access tokens (15-minute expiry) via Flask-JWT-Extended
- AES-GCM encryption with a per-user data key
- Scrypt key derivation from the master password
- Recovery-key wrapping of the per-user data key
- Password-entry listing, creation, reveal, editing, and deletion
- AES-GCM encryption for stored password values
- Entries scoped to the authenticated user's JWT identity
- ML-based phishing screening for URLs submitted with new entries
- Trusted-domain allowlisting, suspicious-URL confirmation, and audit/phishing logs
- Database migrations with Flask-Migrate / Alembic
- CORS enabled for local frontend dev servers and the deployed frontend domains
- `admin_required` decorator that restricts routes to users with the `admin` role
- Admin-only user summary and phishing-log endpoints
- Health-check endpoint
- Pytest coverage for cryptography, phishing features, authentication/recovery, and admin-route access

## Tech stack

| Area | Library |
|------|---------|
| Web framework | Flask 3.1 |
| Frontend | Next.js 15, React 19, and Tailwind CSS 4 |
| ORM | Flask-SQLAlchemy / SQLAlchemy 2.1 |
| Migrations | Flask-Migrate (Alembic) |
| Auth | Flask-JWT-Extended |
| CORS | Flask-CORS |
| Phishing detection | pandas, scikit-learn (logistic regression + random forest), and joblib |
| Database | PostgreSQL through `psycopg` |
| Config | python-dotenv |

## Project structure

```
secure-vault/
├── frontend/
│   ├── app/                    # Next.js routes, layout, and global styles
│   ├── components/             # Shared navigation, session, and page components
│   ├── lib/                    # API client and frontend types
│   ├── package.json
│   ├── pnpm-lock.yaml
│   └── next.config.ts
└── backend/
    ├── requirements.txt
    ├── pytest.ini
    ├── config.py              # Config class, reads environment variables
    ├── .env.example           # Template for required env vars
    ├── .flaskenv              # FLASK_APP / FLASK_DEBUG
    ├── app/
    │   ├── __init__.py        # App factory, health route
    │   ├── extensions.py      # db, migrate, jwt instances
    │   ├── models.py          # User, PasswordEntry, AuditLog, PhishingLog
    │   ├── crypto.py          # Key derivation, AES-GCM, and recovery keys
    │   ├── keycache.py        # Short-lived session data-key cache
    │   ├── auth_utils.py      # admin_required role-check decorator
    │   ├── phishing/          # URL feature extraction and model prediction
    │   └── routes/
    │           ├── auth.py        # /auth blueprint
    │           ├── vault.py       # JWT-protected /vault blueprint
    │           └── admin.py       # role-protected /admin blueprint
    ├── data/                  # Optional trusted-domain list
    ├── ml/                    # Trained model and training/evaluation scripts
    └── migrations/            # Alembic migration history
```

## Getting started

### Prerequisites

- Python 3.11+
- PostgreSQL, with an empty database for the app

### Setup

```bash
python -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
SECRET_KEY=<a-long-random-string>
JWT_SECRET_KEY=<another-long-random-string>
DATABASE_URL=postgresql+psycopg://user:password@localhost:5432/secure_vault
```

> All three are required. Set `JWT_SECRET_KEY`, which signs tokens, separately from `SECRET_KEY`.

Generate secure values with:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

### Run migrations

```bash
cd backend
flask db upgrade
```

### Start the server

```bash
cd backend
flask run
```

The API is served at `http://127.0.0.1:5000`.

Cross-origin requests are accepted from `http://localhost:3000`,
`http://localhost:5173`, `https://securevault.amardeeplimbu.com.np`, and
`https://secure-vault-orpin.vercel.app` by default. To allow another frontend,
add its exact origin to `CORS_ORIGINS` on the backend. Multiple origins can be
comma-separated.

### Set up an admin account

There are no default admin credentials. First create an account through the frontend, then promote that account from the `backend` directory:

```bash
flask make-admin you@example.com
```

Sign in with the same email and password. If you forget the password, reset it through the frontend using the recovery key saved when you registered.

### Start the Next.js frontend

In a separate terminal:

```bash
cd frontend
pnpm install
pnpm dev
```

Open `http://localhost:3000`. The frontend connects to `http://127.0.0.1:5000` by default; set `NEXT_PUBLIC_API_URL` before starting Next.js if the API is hosted elsewhere.

### Deployment

Deploy the frontend and API as separate services by setting the deployment root to
`frontend/` for the Next.js app and `backend/` for the Flask API. Build and start
the frontend with `pnpm build` and `pnpm start`; install the API dependencies from
`requirements.txt` and run Flask from `backend/`. Set `NEXT_PUBLIC_API_URL` to
the deployed API URL when building the frontend. Add any frontend origins not
listed above to `CORS_ORIGINS` in the backend service.

Run backend tests from `backend/` with:

```bash
pytest
```

## API reference

### `GET /`
Health check.

```json
{ "status": "ok" }
```

### `POST /auth/signup`
Register a new user. The email is normalized to lowercase. The response includes a recovery key; store it securely because it is required to reset the master password.

Request:
```json
{
  "first_name": "Ada",
  "last_name": "Lovelace",
  "email": "ada@example.com",
  "password": "at-least-8-chars"
}
```

| Status | Meaning |
|--------|---------|
| 201 | Created. Returns `{ "id", "email", "recovery_key" }` |
| 400 | Missing fields, or password shorter than 8 characters |
| 409 | Email already registered |

### `POST /auth/login`
Request:
```json
{ "email": "ada@example.com", "password": "at-least-8-chars" }
```

| Status | Meaning |
|--------|---------|
| 200 | Returns `{ "access_token": "<jwt>" }` |
| 401 | Invalid email or password |

### `GET /auth/me`
Requires the header `Authorization: Bearer <access_token>`.

| Status | Meaning |
|--------|---------|
| 200 | Returns `{ "id", "email", "first_name", "role" }` |
| 401 | Missing, invalid or expired token |
| 404 | User no longer exists |

### `POST /auth/refresh`
Requires the header `Authorization: Bearer <access_token>`. Returns a new 15-minute token and moves the cached data key to it; the old token can no longer decrypt entries or be refreshed. The frontend calls this while the app is open and signs out after 15 minutes of inactivity.

| Status | Meaning |
|--------|---------|
| 200 | Returns `{ "access_token": "<jwt>" }` |
| 401 | Missing, invalid or expired token, or no cached data key |

### `POST /auth/logout`
Requires the header `Authorization: Bearer <access_token>`. Removes the token's cached data key.

| Status | Meaning |
|--------|---------|
| 204 | Logged out |
| 401 | Missing, invalid or expired token |

### `POST /auth/change-password`
Requires authentication. Re-encrypts the existing per-user data key with a key derived from the new password.

Request:
```json
{
  "old_password": "current-password",
  "new_password": "new-password"
}
```

| Status | Meaning |
|--------|---------|
| 200 | Password changed |
| 400 | New password is too short or the old password is incorrect |
| 401 | Missing, invalid or expired token |

### `POST /auth/recover`
Resets the master password using the recovery key returned by signup. The recovery key is accepted case-insensitively and with spaces or hyphens.

Request:
```json
{
  "email": "ada@example.com",
  "recovery_key": "recovery-key-from-signup",
  "new_password": "new-password"
}
```

| Status | Meaning |
|--------|---------|
| 200 | Password reset |
| 400 | Invalid email/recovery key or new password is too short |

### `GET /admin/users`
Requires an access token for a user whose role is `admin`. Returns a JSON array of users with their password-entry counts. This endpoint is not paginated.

Each user object contains `id`, `email`, `name`, `role`, `created_at` (ISO 8601 string or `null`), and `entries`.

| Status | Meaning |
|--------|---------|
| 200 | Returns the user list |
| 401 | Missing, invalid or expired token |
| 403 | Authenticated user is not an admin |

### `GET /admin/logs`
Requires an access token for a user whose role is `admin`. Returns phishing-screening logs, newest first. An optional `verdict` query parameter filters by exact verdict. `limit` defaults to `50` and is capped at `200` (minimum `1`); `offset` defaults to `0` and cannot be negative. No matching logs returns an empty array.

Each log object contains `id`, `ts` (ISO 8601 timestamp), `user` (email or `null`), `url`, `verdict`, `probability`, and `notes`.

| Status | Meaning |
|--------|---------|
| 200 | Returns the matching phishing logs |
| 401 | Missing, invalid or expired token |
| 403 | Authenticated user is not an admin |

Example requests (use an access token belonging to an admin):
```bash
curl localhost:5000/admin/users \
  -H "Authorization: Bearer $ADMIN_TOKEN"

curl "localhost:5000/admin/logs?verdict=blocked&limit=50&offset=0" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

### `GET /vault`
Requires authentication. Returns password entries owned by the authenticated user, ordered by newest first.

| Status | Meaning |
|--------|---------|
| 200 | Returns the user's entries |
| 401 | Missing, invalid or expired token |

### `POST /vault/check-url`
Requires authentication. Checks a URL without opening it and records the result in the phishing scan log. URLs without a scheme are treated as HTTPS.

Request:
```json
{ "url": "https://example.com/login" }
```

| Status | Meaning |
|--------|---------|
| 200 | Returns the verdict, probability, and screening reason |
| 400 | Missing or invalid HTTP(S) URL |
| 401 | Missing, invalid or expired token |

### `POST /vault`
Requires authentication. Creates an encrypted password entry.

Request:
```json
{
  "title": "Example Account",
  "username": "ada",
  "password": "entry-secret",
  "url": "https://example.com",
  "category": "Security"
}
```

`category` may be `Email`, `Development`, `Entertainment`, `Finance`, `Security`, `System`, or `Other`. It defaults to `Other`.

The submitted URL is screened before the entry is saved. High-confidence phishing URLs are blocked. Suspicious URLs, and any URL when the phishing model is unavailable, return `422` and are not saved unless the request is repeated with `"confirm": true`; blocked URLs cannot be overridden. Screening results and password-creation or blocked-URL audit events are recorded.

To confirm a suspicious URL:
```json
{
  "title": "Example Account",
  "username": "ada",
  "password": "entry-secret",
  "url": "https://example.com",
  "category": "Security",
  "confirm": true
}
```

| Status | Meaning |
|--------|---------|
| 201 | Returns the created entry metadata |
| 400 | Missing fields or invalid category |
| 401 | Missing, invalid or expired token, or no cached data key |
| 409 | The user already has an entry for that URL |
| 422 | URL is suspicious or could not be scanned and needs confirmation, or is blocked as high-confidence phishing |

### `POST /vault/<entry_id>/reveal`
Requires authentication. Decrypts and returns the password for an entry owned by the user.

| Status | Meaning |
|--------|---------|
| 200 | Returns `{ "password": "<plaintext>" }` |
| 401 | Missing, invalid or expired token, or no cached data key |
| 404 | Entry not found or not owned by the user |
| 500 | The encrypted password could not be decrypted |

### `POST /vault/<entry_id>`
Requires authentication. Updates entry fields and/or re-encrypts a new password. A changed `url` is screened as in `POST /vault`, including `"confirm": true`.

Request fields are optional:
```json
{
  "title": "Updated title",
  "username": "new-username",
  "url": "https://updated.example.com",
  "category": "Development",
  "favorite": true,
  "password": "new-entry-secret"
}
```

| Status | Meaning |
|--------|---------|
| 200 | Returns the updated entry metadata |
| 400 | Invalid category, or a blank `title`, `username` or `url` |
| 401 | Missing, invalid or expired token, or no cached data key when changing the password |
| 404 | Entry not found or not owned by the user |
| 409 | URL conflicts with another entry |
| 422 | New URL needs confirmation or is blocked |

### `DELETE /vault/<entry_id>`
Requires authentication. Deletes an entry owned by the user.

| Status | Meaning |
|--------|---------|
| 204 | Entry deleted |
| 401 | Missing, invalid or expired token |
| 404 | Entry not found or not owned by the user |

### Example

```bash
curl -X POST localhost:5000/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"first_name":"Ada","last_name":"Lovelace","email":"ada@example.com","password":"supersecret1"}'

TOKEN=$(curl -s -X POST localhost:5000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ada@example.com","password":"supersecret1"}' | python -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

curl localhost:5000/auth/me -H "Authorization: Bearer $TOKEN"

curl -X POST localhost:5000/vault \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Example","username":"ada","password":"entry-secret","url":"https://example.com","category":"Security"}'

curl localhost:5000/vault -H "Authorization: Bearer $TOKEN"
```

## Phishing model

The API loads `ml/model-16.joblib` by default. Set `PHISHING_MODEL_PATH` in the
backend environment to select another model, such as `ml/model.joblib` for the
original full-size model. Relative paths are resolved from `backend/`.

URLs are scored by two stacked models:

1. **Logistic regression** on character 3–5-gram TF-IDF of the URL produces an `ngram_score`.
2. **Random forest** (16 trees, max depth 20, balanced class weights) combines `ngram_score` with hand-crafted URL features from `app/phishing`.

The decision threshold is chosen from out-of-fold scores so that about 2% of legitimate training URLs are flagged (target FPR 2%). The current 16-tree model's threshold is **0.685**; its measured held-out false-positive rate was **6.1%**. The original full-size model's threshold is **0.678**.

### Full-size model baseline

The results below are from the original full-size model (`ml/model.joblib`), not
the current 16-tree default.

### Training data

`data/urls_combined.csv` (built by `ml/import_datasets.py`): 740,741 unique URLs (527,722 legit, 213,019 phishing).

| Source | Rows |
|--------|------|
| Kaggle phishing URL dataset | 507,195 |
| PhiUSIIL (UCI), scheme and `www.` stripped | 233,546 |

Train and test are split 80/20 by registered domain (`GroupShuffleSplit`), so no domain appears on both sides. Out-of-fold scores use `GroupKFold` for the same reason.

### Results on unseen data

Measured with `ml/evaluate.py` against the saved `ml/model.joblib` (December 2026):

| Test set | Rows | Result |
|----------|------|--------|
| Fresh OpenPhish feed (`data/fresh_openphish.csv`), kept out of training | 300 phishing | **88.3%** caught |
| Tranco/top-1m domains not seen in training (random sample of 50,000) | 46,949 legit | **86.8%** correctly allowed (13.2% false positives) |

The false positive rate on unseen popular domains is well above the 2% target. The top-1m list contains bare domains with no path, unlike the training data, and those domains are not covered by the trusted-domain allowlist (`data/trusted_domains.txt`) the API checks first. That is why the vault asks the user to confirm a suspicious URL instead of rejecting it outright.

### Reproducing

Run from `backend/`:

```bash
python ml/import_datasets.py                 # build the training and OpenPhish files
python ml/train.py                           # train 16 trees; save ml/model-16.joblib
python ml/evaluate.py data/fresh_openphish.csv # evaluate the default 16-tree model
python ml/evaluate.py other.csv --exclude-seen --train-data data/urls_combined.csv
```

## Data model

**users**

| Column | Type | Notes |
|--------|------|-------|
| id | Integer | Primary key |
| first_name, last_name | String(80) | Required |
| email | String(120) | Unique, required |
| password_hash | String(256) | Werkzeug hash |
| role | String(20) | Defaults to `user` on signup |
| kdf_salt | LargeBinary(16) | Per-user Scrypt salt |
| wrapped_key | LargeBinary | AES-GCM-wrapped per-user data key |
| recovery_wrapped_key | LargeBinary | Recovery-key-wrapped per-user data key |
| created_at | DateTime | UTC |

**password_entries**

| Column | Type | Notes |
|--------|------|-------|
| id | Integer | Primary key |
| user_id | Integer | FK to `users.id`, indexed |
| title, username | String(100) | Required |
| password_enc | LargeBinary | AES-GCM-encrypted password data |
| url | String(255) | Required. Unique per user (`uq_user_url`) |
| category | String(50) | Defaults to `Other` |
| favorite | Boolean | Defaults to `False` |
| created_at | DateTime | UTC |

**audit_logs**

Records entry creation, reveal, edit and deletion, and blocked-URL events. Edits list the changed field names, never the password.

| Column | Type | Notes |
|--------|------|-------|
| id | Integer | Primary key |
| ts | DateTime | UTC timestamp |
| user_id | Integer | Nullable FK to `users.id`; set to null when the user is deleted |
| action | String(50) | Event action |
| detail | Text | Optional event details |

**phising_logs** (table name as defined in the current schema)

Records URL-screening verdicts and model probabilities.

| Column | Type | Notes |
|--------|------|-------|
| id | Integer | Primary key |
| ts | DateTime | UTC timestamp |
| user_id | Integer | Nullable FK to `users.id`; set to null when the user is deleted |
| url | Text | Screened URL |
| verdict | String | `allowed`, `warned`, or `blocked` |
| probability | Float | Model phishing probability |
| notes | Text | Screening reason, if any |

## Roadmap

- [x] CRUD endpoints for password entries (JWT-protected, scoped to the owner)
- [x] Use the per-user data key to encrypt and decrypt `password_enc`
- [x] Role-based access control for `/admin/users` and `/admin/logs`
- [x] Responsive Next.js password-vault frontend
