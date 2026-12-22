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
