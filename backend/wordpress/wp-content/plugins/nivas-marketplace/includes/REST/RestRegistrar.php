<?php
/**
 * REST namespace registration.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\REST;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers all routes under /wp-json/nivas/v1/.
 */
final class RestRegistrar {

	public static function namespace(): string {
		return NIVAS_MARKETPLACE_REST_NAMESPACE;
	}

	public static function register_hooks(): void {
		add_action( 'rest_api_init', array( self::class, 'register_routes' ) );
	}

	/**
	 * Register foundation controllers only. No business endpoints exist yet.
	 */
	public static function register_routes(): void {
		( new HealthController() )->register_routes();
	}
}
