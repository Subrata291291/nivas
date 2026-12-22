# Nivas Marketplace — Phase 26 Foundation

## Scope

Foundation only: bootstrap, autoloading, activation/deactivation hooks, wp-config validation, dedicated `wpdb` connection, migration runner skeleton (zero migrations), role/capability skeleton, `/wp-json/nivas/v1/` namespace with mandatory `permission_callback`, security utilities, and an Admin health page.

No business tables, endpoints, subscription/payment/lead/property moderation rules, or React frontend changes are included.

## Configuration

Define in `wp-config.php` before the "stop editing" line:

- `NIVAS_DB_NAME`
- `NIVAS_DB_USER`
- `NIVAS_DB_PASSWORD`
- `NIVAS_DB_HOST`
- `NIVAS_DB_CHARSET` (optional, default `utf8mb4`)
- `NIVAS_DB_COLLATE` (optional, default empty)

On Hostinger, use a dedicated least-privilege MySQL user scoped only to the Nivas database. Never commit credentials or print them in admin pages, REST responses, or logs.

## Database isolation

`Database\Connection::get()` creates a `Database\DedicatedWpdb` instance (a `\wpdb` subclass) with `$allow_bail = false` and quiet error handling. The global `$wpdb` is never modified. `DedicatedWpdb::init_charset()` uses `NIVAS_DB_CHARSET`/`NIVAS_DB_COLLATE` instead of the WordPress DB constants.

`Connection::status()` runs a `SELECT 1` probe and returns only booleans, missing constant names, and a generic error string.

## REST API

Namespace: `/wp-json/nivas/v1/`

- `GET /health` requires `manage_options` plus REST nonce verification for cookie auth; returns non-sensitive status with `Cache-Control: no-store`.
- `REST\AbstractController::register_route()` refuses to register any route without a callable `permission_callback`.
- Nonce is CSRF protection only; capability checks remain separate and mandatory.

## Security utilities

- `Security\Nonce` — `wp_rest` nonce creation and REST request verification.
- `Security\Sanitizer` — text, textarea, email, slug, bounded integer, and SQL identifier whitelisting.
- `Security\PreparedSql` — identifier quoting and `wpdb::prepare()` wrapper.
- `Security\SafeError` — stable codes and generic messages, no SQL/exception leakage.
- `Security\RateLimiter` — transient primitive with HMAC-hashed subject keys.
- `Security\Redactor` / `Security\AuditLogger` / `Security\Crypto` — interface and redaction placeholders for later phases.

## PHP / Hostinger compatibility

Target PHP 8.2 syntax; verified with MAMP PHP 8.2 CLI. No Composer dependencies, no custom server daemons, no direct filesystem writes. Before deployment, confirm Hostinger PHP version, MySQL database quota, SSL, and backup coverage for both databases.
