<?php
/**
 * WordPress REST nonce / CSRF helpers.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Security;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Centralizes REST nonce verification for cookie-authenticated requests.
 */
final class Nonce {

	public const ACTION = 'wp_rest';

	/**
	 * Create a REST nonce to bootstrap into the frontend as X-WP-Nonce.
	 */
	public static function create(): string {
		return wp_create_nonce( self::ACTION );
	}

	/**
	 * Verify a nonce value against the WordPress REST action.
	 */
	public static function verify( mixed $nonce ): bool {
		if ( ! is_string( $nonce ) || '' === $nonce ) {
			return false;
		}

		return (bool) wp_verify_nonce( sanitize_text_field( wp_unslash( $nonce ) ), self::ACTION );
	}

	/**
	 * Enforce nonce protection for cookie-authenticated REST requests.
	 *
	 * Nonce is CSRF protection, not authorization. Routes must still declare a
	 * capability-based permission_callback.
	 *
	 * @return true|\WP_Error
	 */
	public static function verify_rest_request( \WP_REST_Request $request ): true|\WP_Error {
		$header = $request->get_header( 'x-wp-nonce' );
		if ( is_array( $header ) ) {
			$header = reset( $header );
		}

		if ( is_string( $header ) && '' !== $header ) {
			return self::verify( $header )
				? true
				: SafeError::wp_error( 'nivas_invalid_nonce', 'Invalid REST nonce.', 403 );
		}

		// Authorization header indicates a non-cookie auth mechanism handled by WP core.
		$authorization = $request->get_header( 'authorization' );
		$has_auth      = is_string( $authorization ) && '' !== $authorization;

		if ( ! $has_auth && is_user_logged_in() ) {
			return SafeError::wp_error( 'nivas_missing_nonce', 'REST nonce is required for cookie-authenticated requests.', 403 );
		}

		return true;
	}
}
