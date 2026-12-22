<?php
/**
 * Safe REST error responses.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Security;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Returns stable error codes and generic messages without leaking SQL,
 * exceptions, credentials, hostnames, or personal data.
 */
final class SafeError {

	public static function wp_error( string $code, string $message, int $status = 400 ): \WP_Error {
		return new \WP_Error(
			Sanitizer::slug( $code ),
			Sanitizer::text( $message ),
			array( 'status' => $status )
		);
	}

	public static function response( string $code, string $message, int $status = 400 ): \WP_REST_Response {
		$response = new \WP_REST_Response(
			array(
				'code'    => Sanitizer::slug( $code ),
				'message' => Sanitizer::text( $message ),
			),
			$status
		);
		$response->header( 'Cache-Control', 'no-store' );

		return $response;
	}

	public static function unauthorized(): \WP_Error {
		return self::wp_error( 'nivas_unauthorized', 'Authentication is required.', 401 );
	}

	public static function forbidden(): \WP_Error {
		return self::wp_error( 'nivas_forbidden', 'You do not have permission to access this resource.', 403 );
	}

	public static function invalid_input(): \WP_Error {
		return self::wp_error( 'nivas_invalid_input', 'Invalid request parameters.', 400 );
	}

	public static function not_found(): \WP_Error {
		return self::wp_error( 'nivas_not_found', 'Resource not found.', 404 );
	}

	public static function internal_error(): \WP_Error {
		return self::wp_error( 'nivas_internal_error', 'An internal error occurred.', 500 );
	}
}
