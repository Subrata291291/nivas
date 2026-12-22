<?php
/**
 * Context redaction helper for future audit logging.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Security;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Strips sensitive keys from context arrays before anything is persisted.
 */
final class Redactor {

	private const SENSITIVE_KEYS = array(
		'password',
		'passwd',
		'pass',
		'secret',
		'token',
		'nonce',
		'cookie',
		'authorization',
		'api_key',
		'apikey',
		'private_key',
		'db_host',
		'db_user',
		'db_name',
		'db_password',
	);

	/**
	 * @param array<string, mixed> $context
	 * @return array<string, mixed>
	 */
	public static function context( array $context ): array {
		$safe = array();

		foreach ( $context as $key => $value ) {
			$normalized = strtolower( (string) $key );

			foreach ( self::SENSITIVE_KEYS as $sensitive ) {
				if ( str_contains( $normalized, $sensitive ) ) {
					continue 2;
				}
			}

			if ( is_array( $value ) ) {
				$safe[ $key ] = self::context( $value );
			} elseif ( is_scalar( $value ) || null === $value ) {
				$safe[ $key ] = $value;
			}
		}

		return $safe;
	}
}
