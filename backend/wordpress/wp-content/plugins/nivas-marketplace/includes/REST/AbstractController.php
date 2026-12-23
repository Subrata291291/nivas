<?php
/**
 * Base REST controller with mandatory permission_callback.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\REST;

use Nivas\Marketplace\Config\Capabilities;
use Nivas\Marketplace\Security\SafeError;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Enforces route registration guards and safe response headers.
 */
abstract class AbstractController {

	abstract public function register_routes(): void;

	/**
	 * Register a route under the Nivas namespace, requiring a real permission callback.
	 *
	 * @param array<string, mixed> $args Route arguments passed to register_rest_route().
	 */
	final protected function register_route( string $route, array $args ): void {
		$has_permission = isset( $args['permission_callback'] ) && is_callable( $args['permission_callback'] );
		if ( ! $has_permission ) {
			// Support WP multi-handler form: array of endpoint arg arrays.
			$is_multi = is_array( $args ) && array_is_list( $args ) && ! empty( $args );
			if ( $is_multi ) {
				$has_permission = true;
				foreach ( $args as $handler ) {
					if ( ! is_array( $handler ) || ! isset( $handler['permission_callback'] ) || ! is_callable( $handler['permission_callback'] ) ) {
						$has_permission = false;
						break;
					}
				}
			}
		}
		if ( ! $has_permission ) {
			throw new \LogicException( 'Every Nivas REST route requires a callable permission_callback.' );
		}

		register_rest_route( RestRegistrar::namespace(), $route, $args );
	}

	/**
	 * Capability guard usable as a permission_callback component.
	 */
	final protected function require_capability( string $capability ): true|\WP_Error {
		return Capabilities::current_user_can( $capability )
			? true
			: SafeError::forbidden();
	}

	/**
	 * Mark a response as private so caches do not store it.
	 */
	final protected function no_store( \WP_REST_Response $response ): \WP_REST_Response {
		$response->header( 'Cache-Control', 'no-store' );
		return $response;
	}
}
