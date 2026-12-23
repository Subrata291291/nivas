<?php
/**
 * Base repository conventions for future domain data access.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Database;

use Nivas\Marketplace\Security\PreparedSql;
use Nivas\Marketplace\Security\Sanitizer;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Provides prepared SQL helpers bound to the dedicated Nivas wpdb instance.
 *
 * No concrete repositories are registered in the foundation phase.
 */
abstract class Repository {

	protected \wpdb $db;

	public function __construct( ?\wpdb $db = null ) {
		$connection = $db ?? Connection::get();

		if ( ! $connection instanceof \wpdb ) {
			throw new \RuntimeException( 'Dedicated Nivas database connection is unavailable.' );
		}

		$this->db = $connection;
	}

	/**
	 * Whitelist-validate a table name and return a backtick-quoted identifier.
	 */
	final protected function table( string $name ): string {
		return PreparedSql::identifier( $name );
	}

	/**
	 * Prepare SQL with the dedicated wpdb instance.
	 *
	 * @param list<mixed> $args Values bound with %d, %f, or %s placeholders.
	 */
	final protected function prepare( string $sql, array $args = array() ): string {
		return PreparedSql::prepare( $this->db, $sql, $args );
	}

	/** Execute raw SQL on dedicated connection (use only with prepared/controlled SQL). */
	final public function query( string $sql ) {
		return $this->db->query( $sql );
	}

	final public function begin_transaction(): void {
		$this->db->query( 'START TRANSACTION' );
	}

	final public function commit(): void {
		$this->db->query( 'COMMIT' );
	}

	final public function rollback(): void {
		$this->db->query( 'ROLLBACK' );
	}

	/**
	 * Execute a prepared SELECT and return rows as objects.
	 *
	 * @return array<int, object>
	 */
	final protected function get_rows( string $sql, array $args = array() ): array {
		$results = $this->db->get_results( $this->prepare( $sql, $args ) );
		return is_array( $results ) ? $results : array();
	}

	/**
	 * Sanitize plain text input using WordPress helpers.
	 */
	final protected function clean_text( mixed $value ): string {
		return Sanitizer::text( $value );
	}
}
