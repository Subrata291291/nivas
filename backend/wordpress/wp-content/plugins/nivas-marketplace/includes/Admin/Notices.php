<?php
/**
 * Admin notices for missing configuration or DB failures.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Admin;

use Nivas\Marketplace\Database\Connection;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Surfaces non-sensitive configuration warnings to administrators only.
 */
final class Notices {

	public static function register_hooks(): void {
		add_action( 'admin_notices', array( self::class, 'render' ) );
	}

	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$status = Connection::status();

		if ( $status['connected'] ) {
			return;
		}

		echo '<div class="notice notice-warning is-dismissible"><p>';
		echo '<strong>' . esc_html__( 'Nivas Marketplace:', 'nivas-marketplace' ) . '</strong> ';

		if ( array() !== $status['missing'] ) {
			echo esc_html__( 'Missing wp-config.php constants: ', 'nivas-marketplace' );
			echo esc_html( implode( ', ', $status['missing'] ) );
		} else {
			echo esc_html( $status['error'] ?? 'Dedicated Nivas database connection unavailable.' );
		}

		echo '</p></div>';
	}
}
