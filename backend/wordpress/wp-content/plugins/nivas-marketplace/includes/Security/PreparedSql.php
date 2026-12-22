<?php
/**
 * Prepared SQL conventions.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Security;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Enforces identifier whitelisting and wpdb::prepare() usage.
 */
final class PreparedSql {

	/**
	 * Quote a whitelisted identifier for SQL.
	 */
	public static function identifier( string $name ): string {
		return '`' . Sanitizer::identifier( $name ) . '`';
	}

	/**
	 * Prepare a query against the dedicated wpdb instance.
	 *
	 * @param list<mixed> $args Values for %d, %f, and %s placeholders.
	 */
	public static function prepare( \wpdb $db, string $sql, array $args = array() ): string {
		if ( array() === $args ) {
			return $sql;
		}

		$prepared = $db->prepare( $sql, $args );

		if ( ! is_string( $prepared ) ) {
			throw new \RuntimeException( 'Unable to prepare SQL statement.' );
		}

		return $prepared;
	}

	/**
	 * Check whether a SQL template contains value placeholders.
	 */
	public static function has_placeholders( string $sql ): bool {
		return (bool) preg_match( '/%(?:%|\d+\$?[dfs])/', $sql );
	}
}
