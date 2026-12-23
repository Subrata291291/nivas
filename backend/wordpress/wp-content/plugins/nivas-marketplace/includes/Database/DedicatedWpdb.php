<?php
/**
 * Dedicated wpdb subclass for the separate Nivas database.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Database;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Extends wpdb without ever touching the global $wpdb instance.
 *
 * The parent constructor calls db_connect( true ), which can terminate the
 * request with an HTML database error page. This subclass connects with
 * $allow_bail = false and overrides select() so failures stay quiet and can
 * be reported safely by Connection::status().
 */
final class DedicatedWpdb extends \wpdb {

	/**
	 * @param string $user     Database user from wp-config.php.
	 * @param string $password Database password from wp-config.php.
	 * @param string $name     Database name from wp-config.php.
	 * @param string $host     Database host from wp-config.php.
	 */
	public function __construct(
		string $user,
		#[\SensitiveParameter]
		string $password,
		string $name,
		string $host
	) {
		$this->show_errors     = false;
		$this->suppress_errors = true;
		$this->dbuser          = $user;
		$this->dbpassword      = $password;
		$this->dbname          = $name;
		$this->dbhost          = $host;

		$this->db_connect( false );
		$this->initialize_utc();
	}

	/**
	 * Initialize the UTC session timezone on this dedicated connection only.
	 *
	 * MySQL 5.7 DDL/DML timestamps and UTC_TIMESTAMP(6) comparisons must not
	 * depend on the host session timezone. Direct mysqli_query avoids emitting
	 * WordPress database error pages and never touches the global $wpdb.
	 */
	public function initialize_utc(): bool {
		if ( ! $this->ready || ! $this->dbh instanceof \mysqli ) {
			return false;
		}

		try {
			$result = @mysqli_query( $this->dbh, "SET time_zone = '+00:00'" );
		} catch ( \Throwable $exception ) {
			$result = false;
		}

		if ( false === $result ) {
			$this->ready      = false;
			$this->last_error = 'Unable to initialize the UTC session timezone on the dedicated Nivas database connection.';

			return false;
		}

		return true;
	}

	/**
	 * Read the effective session timezone for diagnostics/tests without credentials.
	 */
	public function session_time_zone(): ?string {
		if ( ! $this->ready || ! $this->dbh instanceof \mysqli ) {
			return null;
		}

		try {
			$result = @mysqli_query( $this->dbh, 'SELECT @@session.time_zone' );
		} catch ( \Throwable $exception ) {
			return null;
		}

		if ( ! $result instanceof \mysqli_result ) {
			return null;
		}

		$row = $result->fetch_row();

		return is_array( $row ) && isset( $row[0] ) ? (string) $row[0] : null;
	}

	/**
	 * Use Nivas charset/collate constants instead of the WordPress DB constants.
	 */
	public function init_charset(): void {
		$charset = \Nivas\Marketplace\Config\Constants::get( 'NIVAS_DB_CHARSET', 'utf8mb4' );
		$collate = defined( 'NIVAS_DB_COLLATE' ) && is_string( NIVAS_DB_COLLATE ) ? NIVAS_DB_COLLATE : '';

		$charset_collate = $this->determine_charset( $charset, $collate );

		$this->charset = $charset_collate['charset'];
		$this->collate = $charset_collate['collate'];
	}

	/**
	 * Select the Nivas database without emitting WordPress's fatal DB error page.
	 *
	 * @param string        $db  Database name.
	 * @param \mysqli|null  $dbh Optional connection handle.
	 * @return bool
	 */
	public function select( $db, $dbh = null ) {
		if ( null === $dbh ) {
			$dbh = $this->dbh;
		}

		if ( ! $dbh instanceof \mysqli || ! mysqli_select_db( $dbh, $db ) ) {
			$this->ready = false;
			return false;
		}

		return true;
	}
}
