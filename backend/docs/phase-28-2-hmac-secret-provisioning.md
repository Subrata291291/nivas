# Nivas Marketplace — Local HMAC Secret Provisioning Procedure (Owner Action)

**Status:** Phase 28.2 preparation only. This plugin **does not** generate, persist, print, commit, or modify `wp-config.php` or any production secret. The owner must provision the secret locally/outside source control before phone-hashing workflows go live.

**Exact constant names verified in** `includes/Security/PhoneHashKeys.php`:

| Constant | Required | Expected type | Meaning |
|---|---|---|---|
| `NIVAS_PHONE_HASH_SECRET` | Yes for hashing | Non-empty string, **≥ 32 bytes** (>= 64 hex chars) | Dedicated HMAC-SHA256 key, independent of `AUTH_SALT` and every WordPress salt and `NIVAS_DB_PASSWORD` |
| `NIVAS_PHONE_HASH_SECRET_VERSION` | Recommended | Integer `>= 1` (e.g. `1`) | Version recorded per hashed row |
| `NIVAS_PHONE_HASH_SECRET_PREVIOUS` | Rotation only | Non-empty string, ≥ 32 bytes | Previous key retained during rotation |
| `NIVAS_PHONE_HASH_SECRET_PREVIOUS_VERSION` | Required if previous secret is set | Integer `>= 1`, different from current version | Version of the previous key |

`AUTH_SALT` (and `AUTH_KEY`, `SECURE_AUTH_KEY`, `SECURE_AUTH_SALT`, `LOGGED_IN_KEY`, `LOGGED_IN_SALT`, `NONCE_KEY`, `NONCE_SALT`, `NIVAS_DB_PASSWORD`) **must never be reused or derived** as the phone HMAC secret. `PhoneHashKeys::readiness()` fails with a generic issue if any of them equals current or previous secret.

## Local provisioning (manual, one-time)

1. Generate a high-entropy secret locally using PHP 8.2 CLI (do **not** paste into chat, tickets, email, source files, or Git):
   ```powershell
   & 'C:\MAMP\bin\php\php8.2.14\php.exe' -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
   ```
   This outputs 64 lowercase hex characters (32 random bytes). Keep it in a password manager / host secrets store.
2. Add to `wp-config.php` **above** `/* That's all, stop editing! Happy publishing. */` (outside the Git repository; verify `wp-config.php` is untracked/ignored before editing):
   ```php
   define( 'NIVAS_PHONE_HASH_SECRET', '<owner-generated-32-byte-secret>' );
   define( 'NIVAS_PHONE_HASH_SECRET_VERSION', 1 );
   ```
   Replace `<owner-generated-32-byte-secret>` with the locally generated value; use an **integer** version constant (not a string).
3. On Hostinger, provision the same constants via server-side configuration / secrets manager outside source control **[Hosting verification]**. Confirm the dedicated database user and secrets are not exposed to web-readable files.
4. Verify readiness **without printing the secret**:
   ```powershell
   & 'C:\MAMP\bin\php\php8.2.14\php.exe' -r "define('ABSPATH','C:/MAMP/htdocs/nivas/'); require 'C:/MAMP/htdocs/nivas/wp-load.php'; var_export(Nivas\Marketplace\Security\PhoneHashKeys::readiness());"
   ```
   Expected: `ready => true`, `configured => true`, `secret_length >= 32`, `current_version => 1`, `issues => []`. No secret value appears in the output.
5. Confirm `/wp-json/nivas/v1/health` and the Admin health page still contain no secret material.

## Rotation (future, not implemented in Phase 28.2)

1. Generate a new ≥ 32-byte secret and choose a new integer version (e.g. `2`).
2. Set `NIVAS_PHONE_HASH_SECRET_PREVIOUS` to the previous secret and `NIVAS_PHONE_HASH_SECRET_PREVIOUS_VERSION` to the previous integer version, then set `NIVAS_PHONE_HASH_SECRET` and `NIVAS_PHONE_HASH_SECRET_VERSION` to the new values.
3. `PhoneHasher::all_hashes()` provides version-specific hashes for dual-key deduplication; a rotation/backfill job is **not** implemented yet and requires owner-approved design.
4. Remove previous constants only after backfill and verification.

## Current status

`NIVAS_PHONE_HASH_SECRET` is **not provisioned** in this environment: `PhoneHashKeys::readiness()` reports a readiness blocker (`ready => false`, `configured => false`). This does not fail unrelated unit or integration tests. No secret was generated or persisted by Phase 28.2.
