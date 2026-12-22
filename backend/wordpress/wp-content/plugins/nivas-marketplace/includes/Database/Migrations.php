<?php
/**
 * Migration runner foundation.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Database;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Versioned migration registry skeleton.
 *
 * IMPORTANT: Phase 26 registers zero migrations and creates zero tables.
 * Business tables must only be introduced in an approved later phase.
 */
final class Migrations {

	public const VERSION_OPTION  = 'nivas_marketplace_db_version';
	public const HISTORY_OPTION  = 'nivas_marketplace_migrations';
	public const BASELINE_VERSION = '0.0.0';

	/**
	 * Ordered list of migration callbacks: version => callable.
	 *
	 * @return array<string, callable>
	 */
	private static function registry(): array {
		return array();
	}

	/**
	 * Run pending migrations. Foundation phase has none.
	 *
	 * @return array{status:string,current_version:string,applied:list<string>,migration_count:int,error:string|null}
	 */
	public static function run(): array {
		$status = Connection::status();

		if ( ! $status['connected'] ) {
			return array(
				'status'          => 'skipped',
				'current_version' => (string) get_option( self::VERSION_OPTION, self::BASELINE_VERSION ),
				'applied'         => array(),
				'migration_count' => count( self::registry() ),
				'error'           => 'Dedicated database is not connected.',
			);
		}

		$current_version = (string) get_option( self::VERSION_OPTION, self::BASELINE_VERSION );
		$applied         = self::get_applied();
		$newly_applied   = array();

		foreach ( self::registry() as $version => $callback ) {
			if ( in_array( $version, $applied, true ) ) {
				continue;
			}

			// Keep migrations atomic and isolated; no schema is defined in this phase.
			$db = Connection::get();
			if ( ! $db instanceof \wpdb ) {
				break;
			}

			$db->query( 'START TRANSACTION' );
			$result = is_callable( $callback ) ? (bool) $callback( $db ) : false;
			$db->query( $result ? 'COMMIT' : 'ROLLBACK' );

			if ( ! $result ) {
				return array(
					'status'          => 'error',
					'current_version' => $current_version,
					'applied'         => $newly_applied,
					'migration_count' => count( self::registry() ),
					'error'           => 'A migration failed; details are withheld from clients.',
				);
			}

			$applied[]       = $version;
			$newly_applied[] = $version;
			$current_version = $version;
		}

		if ( array() !== $newly_applied ) {
			update_option( self::VERSION_OPTION, $current_version, false );
			update_option( self::HISTORY_OPTION, $applied, false );
		} elseif ( false === get_option( self::VERSION_OPTION, false ) ) {
			add_option( self::VERSION_OPTION, self::BASELINE_VERSION, '', false );
			add_option( self::HISTORY_OPTION, array(), '', false );
		}

		return array(
			'status'          => 'ok',
			'current_version' => $current_version,
			'applied'         => $newly_applied,
			'migration_count' => count( self::registry() ),
			'error'           => null,
		);
	}

	/**
	 * @return list<string>
	 */
	public static function get_applied(): array {
		$applied = get_option( self::HISTORY_OPTION, array() );
		return is_array( $applied ) ? array_values( array_filter( $applied, 'is_string' ) ) : array();
	}

	/**
	 * @return array{current_version:string,applied_count:int,registered_count:int,tables_created:int}
	 */
	public static function status(): array {
		return array(
			'current_version'  => (string) get_option( self::VERSION_OPTION, self::BASELINE_VERSION ),
			'applied_count'    => count( self::get_applied() ),
			'registered_count' => count( self::registry() ),
			'tables_created'   => 0,
		);
	}
}
