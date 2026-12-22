<?php
/**
 * Isolated Nivas database connection.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Database;

use Nivas\Marketplace\Config\Constants;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Provides a dedicated wpdb instance for nivas_marketplace.
 *
 * The global $wpdb is never replaced, reassigned, or modified.
 */
final class Connection {

	private static ?\wpdb $instance = null;

	/**
	 * @return \wpdb|null Null when required wp-config constants are missing.
	 */
	public static function get(): ?\wpdb {
		if ( ! Constants::is_configured() ) {
			return null;
		}

		if ( self::$instance instanceof \wpdb ) {
			return self::$instance;
		}

		$settings = Constants::db_settings();

		self::$instance = new DedicatedWpdb(
			$settings['user'],
			$settings['password'],
			$settings['name'],
			$settings['host']
		);

		return self::$instance;
	}

	/**
	 * Safe, non-sensitive connection status for admin UI and health checks.
	 *
	 * @return array{configured:bool,connected:bool,missing:list<string>,error:string|null}
	 */
	public static function status(): array {
		$missing = Constants::missing();

		if ( array() !== $missing ) {
			return array(
				'configured' => false,
				'connected'  => false,
				'missing'    => $missing,
				'error'      => 'Required Nivas database constants are not configured.',
			);
		}

		$db = self::get();

		if ( ! $db instanceof \wpdb || ! $db->ready ) {
			return array(
				'configured' => true,
				'connected'  => false,
				'missing'    => array(),
				'error'      => 'Unable to establish the dedicated Nivas database connection.',
			);
		}

		$probe = $db->get_var( 'SELECT 1' );

		if ( '1' !== (string) $probe ) {
			return array(
				'configured' => true,
				'connected'  => false,
				'missing'    => array(),
				'error'      => 'The dedicated Nivas database did not respond to a connectivity probe.',
			);
		}

		return array(
			'configured' => true,
			'connected'  => true,
			'missing'    => array(),
			'error'      => null,
		);
	}

	/**
	 * Drop the cached connection (for tests or configuration changes).
	 */
	public static function reset(): void {
		self::$instance = null;
	}
}
