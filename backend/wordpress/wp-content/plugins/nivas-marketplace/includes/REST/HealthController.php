<?php
/**
 * Foundation health/status REST controller.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\REST;

use Nivas\Marketplace\Database\Connection;
use Nivas\Marketplace\Database\Migrations;
use Nivas\Marketplace\Security\Nonce;
use Nivas\Marketplace\Security\SafeError;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Exposes non-sensitive foundation status to authorized administrators.
 */
final class HealthController extends AbstractController {

	public function register_routes(): void {
		$this->register_route(
			'/health',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => array( $this, 'get_health' ),
				'permission_callback' => array( $this, 'permission' ),
			)
		);
	}

	/**
	 * @return true|\WP_Error
	 */
	public function permission( \WP_REST_Request $request ): true|\WP_Error {
		if ( ! current_user_can( 'manage_options' ) ) {
			return SafeError::forbidden();
		}

		return Nonce::verify_rest_request( $request );
	}

	/**
	 * Return only non-sensitive status fields. Never return credentials, host, or user names.
	 */
	public function get_health( \WP_REST_Request $request ): \WP_REST_Response {
		$connection = Connection::status();
		$migrations = Migrations::status();

		$response = new \WP_REST_Response(
			array(
				'plugin_version'        => NIVAS_MARKETPLACE_VERSION,
				'php_version'           => PHP_VERSION,
				'wordpress_version'     => get_bloginfo( 'version' ),
				'rest_namespace'        => RestRegistrar::namespace(),
				'configuration_complete' => $connection['configured'],
				'database_connected'    => $connection['connected'],
				'missing_configuration' => $connection['missing'],
				'error'                 => $connection['error'],
				'migrations'            => $migrations,
				'security'              => array(
					'rest_nonce_action'         => Nonce::ACTION,
					'mandatory_permission_check' => true,
					'dedicated_wpdb_instance'  => true,
					'global_wpdb_replaced'     => false,
				),
			),
			200
		);

		return $this->no_store( $response );
	}
}
