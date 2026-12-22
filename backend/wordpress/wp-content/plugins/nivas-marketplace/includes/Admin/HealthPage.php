<?php
/**
 * Minimal WordPress Admin health/status page.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Admin;

use Nivas\Marketplace\Database\Connection;
use Nivas\Marketplace\Database\Migrations;
use Nivas\Marketplace\REST\RestRegistrar;
use Nivas\Marketplace\Security\Nonce;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Displays foundation status without exposing credentials or connection details.
 */
final class HealthPage {

	public static function register_hooks(): void {
		add_action( 'admin_menu', array( self::class, 'register_menu' ) );
		add_action( 'admin_enqueue_scripts', array( self::class, 'enqueue_assets' ) );
	}

	public static function register_menu(): void {
		add_menu_page(
			'Nivas Marketplace',
			'Nivas Marketplace',
			'manage_options',
			'nivas-marketplace',
			array( self::class, 'render' ),
			'dashicons-store',
			80
		);
	}

	public static function enqueue_assets( string $hook_suffix ): void {
		if ( 'toplevel_page_nivas-marketplace' !== $hook_suffix ) {
			return;
		}

		wp_enqueue_style(
			'nivas-marketplace-admin',
			NIVAS_MARKETPLACE_URL . 'assets/css/admin-health.css',
			array(),
			NIVAS_MARKETPLACE_VERSION
		);
	}

	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to view this page.', 'nivas-marketplace' ) );
		}

		$connection = Connection::status();
		$migrations = Migrations::status();
		$db_label   = $connection['connected']
			? 'Connected'
			: ( $connection['configured'] ? 'Connection failed' : 'Not configured' );
		$db_class   = $connection['connected'] ? 'ok' : 'error';

		echo '<div class="wrap nivas-admin-health">';
		echo '<h1>' . esc_html__( 'Nivas Marketplace — Foundation Status', 'nivas-marketplace' ) . '</h1>';
		echo '<p class="description">' . esc_html__( 'Phase 26 foundation diagnostics. No business tables or business rules are active.', 'nivas-marketplace' ) . '</p>';

		echo '<table class="widefat striped nivas-health-table"><tbody>';
		self::row( 'Plugin version', NIVAS_MARKETPLACE_VERSION );
		self::row( 'PHP version', PHP_VERSION );
		self::row( 'WordPress version', get_bloginfo( 'version' ) );
		self::row( 'REST namespace', '/wp-json/' . RestRegistrar::namespace() . '/' );
		self::row( 'Nivas database connection', $db_label, $db_class );
		self::row( 'Migration baseline', $migrations['current_version'] . ' (' . $migrations['registered_count'] . ' registered, ' . $migrations['tables_created'] . ' tables created)' );
		self::row( 'REST nonce action', Nonce::ACTION );
		self::row( 'Permission callbacks', 'Mandatory on all registered routes' );
		self::row( 'Dedicated wpdb instance', 'Enabled; global $wpdb untouched' );
		echo '</tbody></table>';

		if ( array() !== $connection['missing'] ) {
			echo '<div class="notice notice-error inline"><p>';
			echo '<strong>' . esc_html__( 'Missing configuration in wp-config.php:', 'nivas-marketplace' ) . '</strong> ';
			echo esc_html( implode( ', ', $connection['missing'] ) );
			echo '</p></div>';
		} elseif ( null !== $connection['error'] ) {
			echo '<div class="notice notice-error inline"><p>' . esc_html( $connection['error'] ) . '</p></div>';
		}

		echo '</div>';
	}

	private static function row( string $label, string $value, string $css_class = '' ): void {
		echo '<tr>';
		echo '<th scope="row">' . esc_html( $label ) . '</th>';
		echo '<td' . ( '' !== $css_class ? ' class="nivas-status-' . esc_attr( $css_class ) . '"' : '' ) . '>'
			. esc_html( $value ) . '</td>';
		echo '</tr>';
	}
}
