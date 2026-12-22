<?php
/**
 * Plugin Name:       Nivas Marketplace
 * Plugin URI:        https://nivas.local/plugin/nivas-marketplace
 * Description:       Foundation for the Nivas Marketplace WordPress backend: isolated database connection, /wp-json/nivas/v1/ REST namespace, capabilities, security utilities, and admin health status.
 * Version:           0.1.0
 * Requires at least: 6.4
 * Requires PHP:      8.2
 * Author:            Nivas Marketplace
 * License:           GPL-2.0-or-later
 * Text Domain:       nivas-marketplace
 *
 * @package Nivas\Marketplace
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'NIVAS_MARKETPLACE_VERSION', '0.1.0' );
define( 'NIVAS_MARKETPLACE_FILE', __FILE__ );
define( 'NIVAS_MARKETPLACE_DIR', plugin_dir_path( __FILE__ ) );
define( 'NIVAS_MARKETPLACE_URL', plugin_dir_url( __FILE__ ) );
define( 'NIVAS_MARKETPLACE_REST_NAMESPACE', 'nivas/v1' );

/**
 * PSR-4 style autoloader for Nivas\Marketplace\* classes.
 *
 * Maps Nivas\Marketplace\Config\Constants to includes/Config/Constants.php.
 */
spl_autoload_register(
	static function ( string $class ): void {
		$prefix = 'Nivas\\Marketplace\\';

		if ( ! str_starts_with( $class, $prefix ) ) {
			return;
		}

		$relative = substr( $class, strlen( $prefix ) );
		$path     = NIVAS_MARKETPLACE_DIR . 'includes/' . str_replace( '\\', '/', $relative ) . '.php';

		if ( is_readable( $path ) ) {
			require_once $path;
		}
	}
);

register_activation_hook( __FILE__, array( \Nivas\Marketplace\Installer::class, 'activate' ) );
register_deactivation_hook( __FILE__, array( \Nivas\Marketplace\Installer::class, 'deactivate' ) );

add_action( 'plugins_loaded', array( \Nivas\Marketplace\Bootstrap::class, 'init' ) );
