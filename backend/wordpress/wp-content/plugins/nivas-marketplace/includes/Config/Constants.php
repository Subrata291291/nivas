<?php
/**
 * wp-config.php constant validation.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Config;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Reads and validates Nivas database constants. Never stores credentials in plugin files.
 */
final class Constants {

	public const REQUIRED = array(
		'NIVAS_DB_NAME',
		'NIVAS_DB_USER',
		'NIVAS_DB_PASSWORD',
		'NIVAS_DB_HOST',
	);

	public const OPTIONAL_DEFAULTS = array(
		'NIVAS_DB_CHARSET' => 'utf8mb4',
		'NIVAS_DB_COLLATE' => '',
	);

	/**
	 * Return a defined constant value or a safe default.
	 */
	public static function get( string $name, string $default = '' ): string {
		if ( defined( $name ) && is_string( constant( $name ) ) && '' !== constant( $name ) ) {
			return constant( $name );
		}

		return $default;
	}

	/**
	 * Return the names (never values) of missing required constants.
	 *
	 * @return list<string>
	 */
	public static function missing(): array {
		$missing = array();

		foreach ( self::REQUIRED as $name ) {
			if ( ! defined( $name ) || ! is_string( constant( $name ) ) || '' === constant( $name ) ) {
				$missing[] = $name;
			}
		}

		return $missing;
	}

	public static function is_configured(): bool {
		return array() === self::missing();
	}

	/**
	 * Internal database connection parameters. This array contains a secret;
	 * never pass it to responses, views, logs, or telemetry.
	 *
	 * @return array{name:string,user:string,password:string,host:string,charset:string,collate:string}
	 */
	public static function db_settings(): array {
		return array(
			'name'     => self::get( 'NIVAS_DB_NAME' ),
			'user'     => self::get( 'NIVAS_DB_USER' ),
			'password' => self::get( 'NIVAS_DB_PASSWORD' ),
			'host'     => self::get( 'NIVAS_DB_HOST' ),
			'charset'  => self::get( 'NIVAS_DB_CHARSET', self::OPTIONAL_DEFAULTS['NIVAS_DB_CHARSET'] ),
			'collate'  => defined( 'NIVAS_DB_COLLATE' ) && is_string( NIVAS_DB_COLLATE ) ? NIVAS_DB_COLLATE : self::OPTIONAL_DEFAULTS['NIVAS_DB_COLLATE'],
		);
	}
}
