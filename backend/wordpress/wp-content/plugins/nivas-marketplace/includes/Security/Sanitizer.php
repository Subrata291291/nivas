<?php
/**
 * Input sanitization helpers.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Security;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Wraps WordPress sanitization functions with consistent validation behavior.
 */
final class Sanitizer {

	public static function text( mixed $value ): string {
		return sanitize_text_field( (string) $value );
	}

	public static function textarea( mixed $value ): string {
		return sanitize_textarea_field( (string) $value );
	}

	public static function email( mixed $value ): string {
		return sanitize_email( (string) $value );
	}

	public static function slug( mixed $value ): string {
		return sanitize_title( (string) $value );
	}

	/**
	 * Validate and bound an integer value.
	 */
	public static function integer( mixed $value, int $min = PHP_INT_MIN, int $max = PHP_INT_MAX ): int {
		if ( ! is_numeric( $value ) ) {
			throw new \InvalidArgumentException( 'Integer value expected.' );
		}

		$number = (int) $value;

		if ( $number < $min || $number > $max ) {
			throw new \InvalidArgumentException( 'Integer value is outside the allowed range.' );
		}

		return $number;
	}

	/**
	 * Validate a SQL identifier (table or column name) against an explicit whitelist pattern.
	 *
	 * @throws \InvalidArgumentException When the identifier is unsafe.
	 */
	public static function identifier( string $value ): string {
		if ( ! preg_match( '/^[a-z][a-z0-9_]{0,63}$/', $value ) ) {
			throw new \InvalidArgumentException( 'Invalid SQL identifier.' );
		}

		return $value;
	}

	/**
	 * Redaction helper for future diagnostic logging.
	 */
	public static function redact( mixed $value ): string {
		return '[redacted]';
	}
}
