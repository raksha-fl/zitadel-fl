# zitadel-fl

Local ZITADEL development workspace that was built up step by step to test:

- ZITADEL self-hosting with Docker Compose
- a React app using ZITADEL OIDC login
- local password-based login
- Google and GitHub identity-provider setup
- local HTTP SMS relay support
- Fast2SMS forwarding for SMS verification testing

This repository is intentionally a working project snapshot. It includes the current local configuration exactly as used during setup, including `.env`.

## Project layout

- `docker-compose.yml`
  Local ZITADEL stack with Traefik proxy, ZITADEL API, Login UI, Postgres, optional Redis/OTEL, and the SMS relay service.
- `.env`
  Active local configuration used by the stack.
- `.env.example`
  Example environment file with the current supported variables.
- `sms-relay/`
  Development relay that receives ZITADEL HTTP SMS provider payloads and forwards them to Fast2SMS.
- `zitadel-react/`
  React quickstart app configured to authenticate against the local ZITADEL instance.
- `zitadel-compose/`
  Additional compose-related resources and TLS/local compose assets.
- `fastapi/`
  Included FastAPI source tree present in the workspace.

## What was set up

### 1. Local ZITADEL stack

The project was configured to run ZITADEL locally with:

- public base URL: `http://localhost`
- Traefik on port `80`
- ZITADEL Login UI at `http://localhost/ui/v2/login`
- ZITADEL Console at `http://localhost/ui/console`

Key compose behavior:

- `proxy` publishes the local HTTP entrypoint
- `zitadel-api` is configured with Login V2
- `zitadel-login` serves the hosted login UI

### 2. React OIDC app

The React app in `zitadel-react/` was configured to use:

- authority: `http://localhost`
- redirect URI: `http://localhost:3005/callback`
- logout redirect URI: `http://localhost:3005`

This app was tested to the point where:

- local password login works
- tokens are returned and rendered in the UI
- issuer is `http://localhost`

### 3. Google and GitHub login exploration

The project was also used to test external login setup through ZITADEL:

- Google provider configuration
- GitHub provider configuration
- callback handling through `http://localhost/idps/callback`
- account-linking behavior for an existing local user

Local login was verified successfully. External IdP visibility and linking were explored from the same app flow.

### 4. SMS relay and Fast2SMS bridge

The local relay at `sms-relay/server.mjs` now supports:

- receiving ZITADEL HTTP SMS provider payloads
- extracting verification codes
- showing incoming events on `http://localhost:8787`
- forwarding SMS messages to Fast2SMS using the configured API key

Configured environment variables:

- `FAST2SMS_API_KEY`
- `FAST2SMS_ROUTE`
- `FAST2SMS_LANGUAGE`

For local testing, the Fast2SMS quick route (`q`) was used after the OTP route reported account verification restrictions.

## Current local URLs

- ZITADEL Console: `http://localhost/ui/console`
- ZITADEL Login UI: `http://localhost/ui/v2/login`
- React app: `http://localhost:3005`
- SMS relay debug UI: `http://localhost:8787`

## Typical local workflow

### Start ZITADEL

```bash
cd /home/raksha/zitadel
docker compose --env-file .env -f docker-compose.yml up -d --wait
```

### Start the React app

```bash
cd /home/raksha/zitadel/zitadel-react
yarn start
```

### Open the app

```text
http://localhost:3005
```

### Open ZITADEL admin

```text
http://localhost/ui/console?login_hint=zitadel-admin@zitadel.localhost
```

## SMS relay test example

Manual relay test:

```bash
curl -X POST http://localhost:8787/sms \
  -H 'Content-Type: application/json' \
  -d '{
    "contextInfo": {
      "eventType": "user.phone.verification",
      "recipientPhoneNumber": "+919876543210"
    },
    "args": {
      "code": "5599"
    },
    "templateData": {
      "text": "Your verification code is 5599"
    }
  }'
```

## Notes

- This is a local development workspace and contains development-oriented configuration.
- Secrets and local environment values are included in this snapshot because the repository was requested to be pushed exactly as-is.
- The workspace contains embedded source trees that originally came from separate repositories.

## Login UI customization options

You have two main paths for changing the ZITADEL login experience.

### 1. Customize the hosted ZITADEL login

Use this if you want to keep ZITADEL's built-in login page and just change branding.

Go to:

```text
http://localhost/ui/console/settings
```

Then in Default settings you can change:

- logo
- icon
- colors
- font
- hide watermark
- hide loginname suffix
- login behavior like external IdP allowed, register allowed, etc.

Docs:

- Default settings / branding: https://zitadel.com/docs/guides/manage/console/default-settings
- Hosted login overview: https://zitadel.com/docs/guides/integrate/login/hosted-login

Important:

- Hosted Login V2 branding is supported
- texts in Hosted Login V2 cannot currently be fully customized from the console
- layout is still ZITADEL's layout, not fully your own

This path is best if you want:

- quick branding
- no custom auth UI code
- ZITADEL-managed login UX

### 2. Build your own custom login page in this React app

Use this if you want full control over:

- layout
- graphics
- animations
- wording
- step order

ZITADEL supports a custom login UI using OIDC and session APIs.

Docs:

- Custom login UI with OIDC: https://zitadel.com/docs/guides/integrate/login-ui/oidc-standard
- Login app concept: https://zitadel.com/docs/guides/integrate/login-ui/login-app

High-level flow:

1. Your app starts auth
2. You proxy or initiate the OIDC auth request
3. Your custom UI collects username/password, IdP choice, and MFA
4. You create or update a ZITADEL session
5. You finalize the auth request
6. Redirect back to your app callback

For the current React app:

Right now `zitadel-react/src/App.tsx` uses the hosted flow through `zitadel.authorize()`.

If you want a fully custom login page, you would stop relying on the hosted page as the main UI and instead build your own React login screen, then connect it to ZITADEL's login, session, and OIDC APIs.

### Which one should you choose?

- If you only want branding changes: hosted login customization
- If you want a fully redesigned page: custom login UI

Recommendation:

For this project, start with hosted branding first because it is much faster. If you later want a unique design, then build a custom login page in `zitadel-react`.
