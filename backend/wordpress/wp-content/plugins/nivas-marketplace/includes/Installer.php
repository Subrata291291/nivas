<?php
/**
 * Activation and deactivation handlers.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Handles plugin lifecycle events without creating any business tables.
 */
final class Installer {

	/**
	 * Runs on plugin activation.
	 */
	public static function activate(): void {
		Config\Capabilities::register();

		$status = Database\Connection::status();
		update_option( 'nivas_marketplace_activation_status', $status, false );
		update_option( 'nivas_marketplace_activated_at', time(), false );

		// Foundation-only migration runner: registers the baseline version, creates no tables.
		Database\Migrations::run();
	}

	/**
	 * Runs on plugin deactivation. Preserves roles, options, and the separate database.
	 */
	public static function deactivate(): void {
		delete_option( 'nivas_marketplace_activated_at' );
	}
}
