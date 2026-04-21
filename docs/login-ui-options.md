# ZITADEL Login UI Options

This note summarizes the two supported directions for changing the login experience used in this project.

## 1. Hosted ZITADEL login branding

Use this if you want to keep ZITADEL's built-in login page and just change branding.

Open:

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

Best for:

- quick branding
- no custom auth UI code
- ZITADEL-managed login UX

## 2. Custom login page in the React app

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

For this project, `zitadel-react/src/App.tsx` currently uses the hosted flow through `zitadel.authorize()`.

If you want a fully custom login page, you would replace reliance on the hosted page and build your own React login screen tied to ZITADEL's login, session, and OIDC APIs.

## Recommendation

Start with hosted branding first. It is faster and keeps the current setup simple. If you later want a fully unique design, then build a custom login page in `zitadel-react`.
