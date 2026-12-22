<?php
/**
 * Transient-based rate-limiting primitive.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Security;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Foundation utility for future login, inquiry, and private REST throttling.
 * Subject identifiers are hashed rather than stored in plaintext.
 */
final class RateLimiter {

	/**
	 * Check whether the subject is below the limit for the given action.
	 */
	public static function check( string $action, int $limit = 5, int $window_seconds = 300 ): bool {
		return self::count( $action ) < $limit;
	}

	/**
	 * Record a hit and return the current count.
	 */
	public static function hit( string $action, int $window_seconds = 300 ): int {
		$count = self::count( $action ) + 1;
		set_transient( self::key( $action ), $count, $window_seconds );

		return $count;
	}

	private static function count( string $action ): int {
		$value = get_transient( self::key( $action ) );
		return is_numeric( $value ) ? max( 0, (int) $value ) : 0;
	}

	private static function key( string $action ): string {
		$remote = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
		$secret = defined( 'AUTH_SALT' ) && is_string( AUTH_SALT ) ? AUTH_SALT : 'nivas-rate-limiter';
		$hash   = hash_hmac( 'sha256', get_current_user_id() . '|' . $remote, $secret );

		return 'nivas_rl_' . substr( md5( $action ), 0, 16 ) . '_' . substr( $hash, 0, 16 );
	}
}
