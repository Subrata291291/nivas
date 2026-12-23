<?php
/**
 * REST namespace registration.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\REST;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers all routes under /wp-json/nivas/v1/.
 */
final class RestRegistrar {

	public static function namespace(): string {
		return NIVAS_MARKETPLACE_REST_NAMESPACE;
	}

	public static function register_hooks(): void {
		add_action( 'rest_api_init', array( self::class, 'register_routes' ) );
		// Narrow bootstrap exemption: allows cookie-auth session establishment for exact GET nonce route only.
		add_filter( 'rest_authentication_errors', array( self::class, 'neutralize_cookie_nonce_for_bootstrap_route' ), 20, 1 );
	}

	/**
	 * Register foundation + Phase 37.2/37.3 routes.
	 * Login/reactivation are intentionally NOT registered (unresolved owner decisions).
	 */
	public static function register_routes(): void {
		( new HealthController() )->register_routes();
		( new BrokerAuthController() )->register_routes();
		( new BrokerAccountController() )->register_routes();
		( new BrokerListingController() )->register_routes();
		( new BrokerListingImageController() )->register_routes();
		( new AdminBrokerReviewController() )->register_routes();
		( new AdminListingReviewController() )->register_routes();
		( new AdminListingImageController() )->register_routes();
		( new PublicListingImageController() )->register_routes();
	}

	/**
	 * Narrowly prevent WP core from clearing cookie-authenticated user on the read-only nonce bootstrap route.
	 *
	 * Scope (strict): exact GET /nivas/v1/broker/auth/nonce only, only when there is no earlier
	 * authentication error and only when the REST nonce is missing (the condition where WP core
	 * rest_cookie_check_errors() would wp_set_current_user(0) and return true at priority 100).
	 * Returning true here causes WP core's rest_cookie_check_errors() to return early without
	 * clearing the current user. The route's permission callback still requires logged-in +
	 * nivas_view_own_account. All other routes/methods/errors are preserved.
	 *
	 * @param mixed $result
	 * @return mixed
	 */
	public static function neutralize_cookie_nonce_for_bootstrap_route( $result ) {
		// Preserve any earlier authentication error/result.
		if ( ! empty( $result ) ) {
			return $result;
		}

		$method = isset( $_SERVER['REQUEST_METHOD'] ) ? strtoupper( (string) wp_unslash( $_SERVER['REQUEST_METHOD'] ) ) : '';
		if ( $method !== 'GET' ) {
			return $result;
		}
		if ( self::current_rest_route_path() !== '/' . self::namespace() . '/broker/auth/nonce' ) {
			return $result;
		}

		// Only handle the missing-nonce case. If a nonce is present, let WP core validate it normally
		// (invalid nonce must still be rejected by core).
		$nonce = null;
		if ( isset( $_REQUEST['_wpnonce'] ) ) {
			$nonce = sanitize_text_field( wp_unslash( (string) $_REQUEST['_wpnonce'] ) );
		} elseif ( isset( $_SERVER['HTTP_X_WP_NONCE'] ) ) {
			$nonce = sanitize_text_field( wp_unslash( (string) $_SERVER['HTTP_X_WP_NONCE'] ) );
		}
		if ( is_string( $nonce ) && $nonce !== '' ) {
			return $result;
		}

		// Exact bootstrap route, GET, no earlier error, no nonce: prevent core from clearing cookie user.
		// Permission callback on the route enforces logged-in + nivas_view_own_account.
		return true;
	}

	/**
	 * Resolve current REST route path (pretty permalinks or ?rest_route=).
	 */
	private static function current_rest_route_path(): string {
		$rest_prefix = function_exists( 'rest_get_url_prefix' ) ? rest_get_url_prefix() : 'wp-json';
		$uri  = isset( $_SERVER['REQUEST_URI'] ) ? (string) wp_unslash( $_SERVER['REQUEST_URI'] ) : '';
		$path = (string) parse_url( $uri, PHP_URL_PATH );
		$path = '/' . ltrim( $path, '/' );
		$needle = '/' . trim( (string) $rest_prefix, '/' ) . '/';
		$pos = strpos( $path, $needle );
		if ( $pos !== false ) {
			$route = substr( $path, $pos + strlen( $needle ) - 1 );
			return '/' . ltrim( (string) $route, '/' );
		}

		$rest_route = $_GET['rest_route'] ?? null; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only route matching for auth filter.
		if ( is_string( $rest_route ) && $rest_route !== '' ) {
			return '/' . ltrim( wp_unslash( $rest_route ), '/' );
		}
		return '';
	}
}
