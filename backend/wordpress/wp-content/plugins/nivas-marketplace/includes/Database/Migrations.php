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
 * Versioned migration registry with MySQL 5.7-safe recovery rules.
 *
 * IMPORTANT: Migration 0.1.0 is registered for explicit execution only.
 * No migration runs automatically during activation/bootstrap, and no business
 * tables are created by this phase unless an operator explicitly runs migrations.
 * Stored version/history remain 0.0.0/empty until a migration is executed and
 * post-migration schema verification passes.
 *
 * MySQL 5.7 non-transactional DDL warning:
 * - CREATE TABLE / ALTER TABLE cause implicit commits. START TRANSACTION and
 *   ROLLBACK cannot guarantee full schema rollback, so no transactional DDL
 *   wrapper is used here.
 * - Migrations must be idempotent and inspect existing tables and indexes via
 *   information_schema on the dedicated connection before retrying.
 * - Version and history options are updated only after successful post-migration
 *   verification, never before or mid-DDL.
 * - Partial-DDL failure detection blocks unsafe retries and requires manual or
 *   automated recovery (inspect actual schema state, reconcile or restore from
 *   a verified backup, then re-run the idempotent migration). Never drop or
 *   overwrite existing WordPress tables or touch the global $wpdb.
 */
final class Migrations {

	public const VERSION_OPTION   = 'nivas_marketplace_db_version';
	public const HISTORY_OPTION   = 'nivas_marketplace_migrations';
	public const BASELINE_VERSION = '0.0.0';
	public const TABLE_PREFIX     = 'nivas_';

	private const SAFE_TABLE_PATTERN = '/^nivas_[a-z0-9_]+$/i';

	/**
	 * Ordered list of migration callbacks: version => callable.
	 *
	 * Registration does not execute migrations and does not update stored version/history.
	 *
	 * @return array<string, callable>
	 */
	private static function registry(): array {
		return array(
			Migration_0_1_0::VERSION => static function ( \wpdb $db ): bool {
				return Migration_0_1_0::apply( $db )['ok'];
			},
			Migration_0_2_0::VERSION => static function ( \wpdb $db ): bool {
				return Migration_0_2_0::apply( $db )['ok'];
			},
			Migration_0_3_0::VERSION => static function ( \wpdb $db ): bool {
				return Migration_0_3_0::apply( $db )['ok'];
			},
			Migration_0_4_0::VERSION => static function ( \wpdb $db ): bool {
				return Migration_0_4_0::apply( $db )['ok'];
			},
			Migration_0_5_0::VERSION => static function ( \wpdb $db ): bool {
				return Migration_0_5_0::apply( $db )['ok'];
			},
			Migration_0_6_0::VERSION => static function ( \wpdb $db ): bool {
				return Migration_0_6_0::apply( $db )['ok'];
			},
		);
	}

	/**
	 * Tables expected from registered migrations (cumulative).
	 *
	 * @return list<string>
	 */
	public static function expected_tables(): array {
		return array_values( array_unique( array_merge( Migration_0_1_0::tables(), Migration_0_2_0::tables(), Migration_0_3_0::tables(), Migration_0_4_0::tables(), Migration_0_5_0::tables(), Migration_0_6_0::tables() ) ) );
	}

	/**
	 * Expected index names per table: table => list<index> (cumulative).
	 *
	 * @return array<string,list<string>>
	 */
	public static function expected_indexes(): array {
		$indexes = array();
		foreach ( array( Migration_0_1_0::indexes(), Migration_0_2_0::indexes(), Migration_0_3_0::indexes(), Migration_0_4_0::indexes(), Migration_0_5_0::indexes(), Migration_0_6_0::indexes() ) as $set ) {
			foreach ( $set as $table => $names ) {
				$indexes[ $table ] = array_values( array_unique( array_merge( $indexes[ $table ] ?? array(), $names ) ) );
			}
		}
		return $indexes;
	}

	/**
	 * Tables expected for a specific migration version.
	 *
	 * @return list<string>
	 */
	public static function tables_for_version( string $version ): array {
		if ( Migration_0_1_0::VERSION === $version ) {
			return Migration_0_1_0::tables();
		}
		if ( Migration_0_2_0::VERSION === $version ) {
			return Migration_0_2_0::tables();
		}
		if ( Migration_0_3_0::VERSION === $version ) {
			return Migration_0_3_0::tables();
		}
		if ( Migration_0_4_0::VERSION === $version ) {
			return Migration_0_4_0::tables();
		}
		if ( Migration_0_5_0::VERSION === $version ) {
			return Migration_0_5_0::tables();
		}
		if ( Migration_0_6_0::VERSION === $version ) {
			return Migration_0_6_0::tables();
		}

		return array();
	}

	/**
	 * Indexes introduced by a specific migration version.
	 *
	 * @return array<string,list<string>>
	 */
	public static function indexes_for_version( string $version ): array {
		if ( Migration_0_1_0::VERSION === $version ) {
			return Migration_0_1_0::indexes();
		}
		if ( Migration_0_2_0::VERSION === $version ) {
			return Migration_0_2_0::indexes();
		}
		if ( Migration_0_3_0::VERSION === $version ) {
			return Migration_0_3_0::indexes();
		}
		if ( Migration_0_4_0::VERSION === $version ) {
			return Migration_0_4_0::indexes();
		}
		if ( Migration_0_5_0::VERSION === $version ) {
			return Migration_0_5_0::indexes();
		}
		if ( Migration_0_6_0::VERSION === $version ) {
			return Migration_0_6_0::indexes();
		}

		return array();
	}

	/**
	 * Guard against ever reading, altering, or dropping WordPress tables.
	 */
	public static function is_safe_table_name( string $name ): bool {
		return 1 === preg_match( self::SAFE_TABLE_PATTERN, $name )
			&& ! str_starts_with( strtolower( $name ), 'wp_' );
	}

	/**
	 * Inspect schema state on the dedicated Nivas connection only.
	 *
	 * Never queries or mutates the WordPress database / global $wpdb.
	 *
	 * @return array{connected:bool,tables:list<string>,indexes:array<string,list<string>>,expected_tables:list<string>,missing_tables:list<string>,unexpected_tables:list<string>,missing_indexes:array<string,list<string>>}
	 */
	public static function schema_state( ?\wpdb $db = null ): array {
		$db = $db ?? Connection::get();

		$empty = array(
			'connected'        => false,
			'tables'           => array(),
			'indexes'          => array(),
			'expected_tables'  => self::expected_tables(),
			'missing_tables'   => self::expected_tables(),
			'unexpected_tables' => array(),
			'missing_indexes'  => array(),
		);

		if ( ! $db instanceof \wpdb || ! $db->ready ) {
			return $empty;
		}

		$table_rows = $db->get_results(
			$db->prepare(
				'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE %s',
				self::TABLE_PREFIX . '%'
			),
			'ARRAY_A'
		);

		$index_rows = $db->get_results(
			$db->prepare(
				'SELECT TABLE_NAME, INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE %s',
				self::TABLE_PREFIX . '%'
			),
			'ARRAY_A'
		);

		$tables  = array();
		$indexes = array();

		if ( is_array( $table_rows ) ) {
			foreach ( $table_rows as $row ) {
				$name = is_array( $row ) ? (string) ( $row['TABLE_NAME'] ?? '' ) : '';
				if ( self::is_safe_table_name( $name ) && ! in_array( $name, $tables, true ) ) {
					$tables[] = $name;
				}
			}
		}

		if ( is_array( $index_rows ) ) {
			foreach ( $index_rows as $row ) {
				if ( ! is_array( $row ) ) {
					continue;
				}
				$table = (string) ( $row['TABLE_NAME'] ?? '' );
				$index = (string) ( $row['INDEX_NAME'] ?? '' );
				if ( self::is_safe_table_name( $table ) && '' !== $index ) {
					$indexes[ $table ][] = $index;
				}
			}
		}

		foreach ( $indexes as $table => $names ) {
			$indexes[ $table ] = array_values( array_unique( $names ) );
		}

		$expected   = self::expected_tables();
		$expected_indexes = self::expected_indexes();
		$missing    = array_values( array_diff( $expected, $tables ) );
		$unexpected = array_values( array_diff( $tables, $expected ) );
		$missing_indexes = array();

		foreach ( $expected_indexes as $table => $required ) {
			$present = $indexes[ $table ] ?? array();
			$absent  = array_values( array_diff( $required, $present ) );
			if ( array() !== $absent ) {
				$missing_indexes[ $table ] = $absent;
			}
		}

		return array(
			'connected'        => true,
			'tables'           => $tables,
			'indexes'          => $indexes,
			'expected_tables'  => $expected,
			'missing_tables'   => $missing,
			'unexpected_tables' => $unexpected,
			'missing_indexes'  => $missing_indexes,
		);
	}

	/**
	 * Safe partial/inconsistent schema-state detection.
	 *
	 * Clean empty state (no expected tables, no unexpected nivas_ tables, no
	 * missing indexes) is NOT a partial failure: it means migration has not run.
	 * Any unexpected table, missing index, or mixed present/missing expected
	 * table set indicates partial/inconsistent DDL and must block execution.
	 *
	 * @param array<string,mixed> $state Output of schema_state() or an equivalent state map.
	 */
	public static function detect_partial_failure( array $state ): bool {
		if ( empty( $state['connected'] ) ) {
			return true;
		}

		if ( ! empty( $state['partial_failure'] ) ) {
			return true;
		}

		$expected   = is_array( $state['expected_tables'] ?? null ) ? $state['expected_tables'] : array();
		$tables     = is_array( $state['tables'] ?? null ) ? $state['tables'] : array();
		$missing    = is_array( $state['missing_tables'] ?? null ) ? $state['missing_tables'] : array();
		$unexpected = is_array( $state['unexpected_tables'] ?? null ) ? $state['unexpected_tables'] : array();
		$missing_ix = is_array( $state['missing_indexes'] ?? null ) ? $state['missing_indexes'] : array();

		if ( array() !== $unexpected ) {
			return true;
		}

		$present_expected = array_values( array_intersect( $expected, $tables ) );

		// Clean pre-migration state: no expected Nivas tables exist yet.
		// Missing indexes are expected in this state because no tables exist.
		if ( array() === $present_expected && count( $missing ) === count( $expected ) && array() !== $expected ) {
			return false;
		}

		// No expected tables declared (foundation/empty registry): missing indexes are anomalous.
		if ( array() === $expected ) {
			return array() !== $missing_ix || array() !== $missing;
		}

		// Some expected tables exist but others are missing.
		if ( array() !== $missing ) {
			return true;
		}

		// All expected tables exist but required indexes are missing.
		if ( array() !== $missing_ix ) {
			return true;
		}

		return false;
	}

	/**
	 * Verify that all expected tables and indexes exist before retry/completion.
	 *
	 * @param array<string,mixed> $state Output of schema_state() or an equivalent state map.
	 */
	public static function verify_expected( array $state ): bool {
		if ( empty( $state['connected'] ) ) {
			return false;
		}

		$missing    = is_array( $state['missing_tables'] ?? null ) ? $state['missing_tables'] : array();
		$unexpected = is_array( $state['unexpected_tables'] ?? null ) ? $state['unexpected_tables'] : array();
		$missing_ix = is_array( $state['missing_indexes'] ?? null ) ? $state['missing_indexes'] : array();

		return array() === $missing && array() === $unexpected && array() === $missing_ix;
	}

	/**
	 * Verify that tables/indexes for the given applied versions are present with no drift.
	 *
	 * @param list<string>        $applied_versions
	 * @param array<string,mixed> $state
	 */
	public static function verify_expected_for_versions( array $applied_versions, array $state ): bool {
		if ( empty( $state['connected'] ) ) {
			return false;
		}

		$tables     = is_array( $state['tables'] ?? null ) ? $state['tables'] : array();
		$unexpected = is_array( $state['unexpected_tables'] ?? null ) ? $state['unexpected_tables'] : array();
		$missing_ix = is_array( $state['missing_indexes'] ?? null ) ? $state['missing_indexes'] : array();

		$expected = array();
		$expected_ix = array();
		foreach ( $applied_versions as $version ) {
			$expected = array_merge( $expected, self::tables_for_version( $version ) );
			foreach ( self::indexes_for_version( $version ) as $table => $names ) {
				$expected_ix[ $table ] = array_values( array_unique( array_merge( $expected_ix[ $table ] ?? array(), $names ) ) );
			}
		}
		$expected = array_values( array_unique( $expected ) );

		$missing = array_values( array_diff( $expected, $tables ) );
		if ( array() !== $missing || array() !== $unexpected ) {
			return false;
		}

		foreach ( $missing_ix as $table => $indexes ) {
			if ( ! in_array( $table, $expected, true ) ) {
				continue;
			}
			$required = $expected_ix[ $table ] ?? array();
			$relevant = array_values( array_intersect( $indexes, $required ) );
			if ( array() !== $relevant ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Run pending migrations explicitly. Never call from activation/bootstrap.
	 *
	 * @param bool $apply_pending Must be true to execute pending migrations.
	 *
	 * @return array{status:string,current_version:string,applied:list<string>,migration_count:int,error:string|null}
	 */
	public static function run( bool $apply_pending = false ): array {
		$status          = Connection::status();
		$current_version = (string) get_option( self::VERSION_OPTION, self::BASELINE_VERSION );
		$registry        = self::registry();

		if ( ! $status['connected'] ) {
			return array(
				'status'          => 'skipped',
				'current_version' => $current_version,
				'applied'         => array(),
				'migration_count' => count( $registry ),
				'error'           => 'Dedicated database is not connected.',
			);
		}

		$db = Connection::get();

		// Verify schema state before attempting any migration or retry.
		$state = self::schema_state( $db );
		$partial = self::detect_partial_failure( $state );
		$applied = self::get_applied();
		$pending = array_values(
			array_filter(
				array_keys( $registry ),
				static fn ( string $version ): bool => ! in_array( $version, $applied, true )
			)
		);

		if ( $partial ) {
			$clean_pending = self::is_clean_pending_state( $state, $pending, $applied, $current_version, $db );
			if ( $clean_pending['ok'] ) {
				// State A / clean next migration: not a partial failure; fall through to normal pending path.
				$partial = false;
			} else {
				$recovery = self::recovery_plan( $state, $pending, $applied, $current_version, $db );
				if ( ! $recovery['eligible'] ) {
					return array(
						'status'          => 'error',
						'current_version' => $current_version,
						'applied'         => array(),
						'migration_count' => count( $registry ),
						'error'           => $recovery['error'],
					);
				}

				if ( ! $apply_pending ) {
					return array(
						'status'          => 'pending_recovery',
						'current_version' => $current_version,
						'applied'         => array(),
						'migration_count' => count( $registry ),
						'error'           => 'Partial migration state is eligible for explicit recovery, but execution was not requested. No DDL executed.',
					);
				}

				return self::run_recovery( $db, $registry, $applied, $current_version, $recovery );
			}
		}

		$newly_applied = array();

		// Explicit-execution guard: never apply DDL unless the caller opts in.
		if ( array() !== $pending && ! $apply_pending ) {
			return array(
				'status'          => 'pending',
				'current_version' => $current_version,
				'applied'         => array(),
				'migration_count' => count( $registry ),
				'error'           => 'Pending migrations are registered but explicit execution was not requested. No DDL executed.',
			);
		}

		foreach ( $registry as $version => $callback ) {
			if ( in_array( $version, $applied, true ) ) {
				continue;
			}

			$pre_state = self::schema_state( $db );
			if ( self::detect_partial_failure( $pre_state ) ) {
				$remaining_pending = array_values( array_filter(
					array_keys( $registry ),
					static fn ( string $v ): bool => ! in_array( $v, $applied, true )
				) );
				$clean_pending = self::is_clean_pending_state( $pre_state, $remaining_pending, $applied, $current_version, $db );
				if ( ! $clean_pending['ok'] ) {
					return array(
						'status'          => 'error',
						'current_version' => $current_version,
						'applied'         => $newly_applied,
						'migration_count' => count( $registry ),
						'error'           => 'Schema verification failed before migration retry; recovery is required.',
					);
				}
				// Clean next-migration state (e.g. 0.1.0 applied, 0.2.0 tables absent): continue.
			}

			// If schema already fully matches but history is missing, block automatic reconciliation.
			// Exception: table/index state can be fully present while a column-only migration (e.g. 0.5.0)
			// is still pending; allow idempotent apply only when applied spec verifies and target spec does not.
			if ( self::verify_expected( $pre_state ) && ! in_array( $version, $applied, true ) ) {
				$target_spec_ok  = self::verify_migration_spec( $version, $db );
				$applied_spec_ok = array() === $applied ? true : self::verify_migration_spec( (string) end( $applied ), $db );
				if ( $target_spec_ok || ! $applied_spec_ok ) {
					return array(
						'status'          => 'error',
						'current_version' => $current_version,
						'applied'         => $newly_applied,
						'migration_count' => count( $registry ),
						'error'           => 'Schema exists but migration history is inconsistent; manual reconciliation is required.',
					);
				}
				// Clean table/index state with pending column-level spec delta: continue to explicit apply.
			}

			// MySQL 5.7 DDL causes implicit commits; do not wrap in a transaction.
			$result = is_callable( $callback ) ? (bool) $callback( $db ) : false;

			// Update version/history only after successful post-migration validation.
			$post_state = self::schema_state( $db );
			$applied_so_far = array_merge( $applied, array( $version ) );
			$verified   = self::verify_expected_for_versions( $applied_so_far, $post_state ) && self::verify_migration_spec( $version, $db );
			if ( ! $result || ! $verified ) {
				return array(
					'status'          => 'error',
					'current_version' => $current_version,
					'applied'         => $newly_applied,
					'migration_count' => count( $registry ),
					'error'           => 'Migration failed post-migration verification; schema may be partially applied. Inspect schema and follow recovery runbook.',
				);
			}

			$applied[]       = $version;
			$newly_applied[] = $version;
			$current_version = $version;
		}

		if ( array() !== $newly_applied ) {
			update_option( self::VERSION_OPTION, $current_version, false );
			update_option( self::HISTORY_OPTION, $applied, false );
		} elseif ( false === get_option( self::VERSION_OPTION, false ) && array() === $registry ) {
			// Foundation-only baseline record when no migrations are registered.
			add_option( self::VERSION_OPTION, self::BASELINE_VERSION, '', false );
			add_option( self::HISTORY_OPTION, array(), '', false );
		}

		return array(
			'status'          => 'ok',
			'current_version' => $current_version,
			'applied'         => $newly_applied,
			'migration_count' => count( $registry ),
			'error'           => null,
		);
	}

	/**
	 * @return list<string>
	 */
	public static function registered_versions(): array {
		return array_keys( self::registry() );
	}

	/**
	 * Verify a specific migration version against its expected schema spec.
	 */
	public static function verify_migration_spec( string $version, ?\wpdb $db = null ): bool {
		if ( Migration_0_1_0::VERSION === $version ) {
			$result = SchemaInspector::verify_against_spec( Migration_0_1_0::expected_schema(), $db );
			return ! empty( $result['ok'] );
		}
		if ( Migration_0_2_0::VERSION === $version ) {
			$result = SchemaInspector::verify_against_spec( Migration_0_2_0::expected_schema(), $db );
			return ! empty( $result['ok'] );
		}
		if ( Migration_0_3_0::VERSION === $version ) {
			$result = SchemaInspector::verify_against_spec( Migration_0_3_0::expected_schema(), $db );
			return ! empty( $result['ok'] );
		}
		if ( Migration_0_4_0::VERSION === $version ) {
			$result = SchemaInspector::verify_against_spec( Migration_0_4_0::expected_schema(), $db );
			return ! empty( $result['ok'] );
		}
		if ( Migration_0_5_0::VERSION === $version ) {
			$result = SchemaInspector::verify_against_spec( Migration_0_5_0::expected_schema(), $db );
			return ! empty( $result['ok'] );
		}
		if ( Migration_0_6_0::VERSION === $version ) {
			$result = SchemaInspector::verify_against_spec( Migration_0_6_0::expected_schema(), $db );
			return ! empty( $result['ok'] );
		}

		return false;
	}

	/**
	 * Detect a clean "next migration pending" state (not partial failure).
	 *
	 * Example: 0.1.0 fully applied/verified, 0.2.0 pending, no 0.2.0 tables exist yet.
	 *
	 * @param array<string,mixed> $state
	 * @param list<string>        $pending
	 * @param list<string>        $applied
	 * @return array{ok:bool,reason:string}
	 */
	private static function is_clean_pending_state( array $state, array $pending, array $applied, string $current_version, \wpdb $db ): array {
		$no = array( 'ok' => false, 'reason' => '' );
		if ( array() === $pending ) {
			return $no;
		}

		$expected   = is_array( $state['expected_tables'] ?? null ) ? $state['expected_tables'] : array();
		$tables     = is_array( $state['tables'] ?? null ) ? $state['tables'] : array();
		$missing    = is_array( $state['missing_tables'] ?? null ) ? $state['missing_tables'] : array();
		$unexpected = is_array( $state['unexpected_tables'] ?? null ) ? $state['unexpected_tables'] : array();
		$missing_ix = is_array( $state['missing_indexes'] ?? null ) ? $state['missing_indexes'] : array();

		if ( array() !== $unexpected ) {
			return $no;
		}

		// History/version must be consistent with applied set.
		$expected_version = array() === $applied ? self::BASELINE_VERSION : end( $applied );
		if ( $current_version !== $expected_version ) {
			return $no;
		}

		$applied_tables = array();
		foreach ( $applied as $version ) {
			$applied_tables = array_merge( $applied_tables, self::tables_for_version( $version ) );
		}
		$pending_tables = array();
		foreach ( $pending as $version ) {
			$pending_tables = array_merge( $pending_tables, self::tables_for_version( $version ) );
		}

		// Missing tables must be exactly pending migration tables (none started partially).
		sort( $missing );
		$sorted_pending_tables = $pending_tables;
		sort( $sorted_pending_tables );
		if ( $missing !== $sorted_pending_tables ) {
			return $no;
		}

		// Present tables must be exactly applied migration tables.
		$sorted_tables = $tables;
		sort( $sorted_tables );
		$sorted_applied_tables = $applied_tables;
		sort( $sorted_applied_tables );
		if ( $sorted_tables !== $sorted_applied_tables ) {
			return $no;
		}

		// No missing indexes on any present table, except indexes explicitly introduced by the pending migration
		// on already-existing tables (e.g. 0.3.0 adds uq_broker_email to broker_profile).
		$missing_ix_present = $missing_ix;
		foreach ( $pending_tables as $table ) {
			unset( $missing_ix_present[ $table ] );
		}
		$allowed_pending_indexes = array();
		foreach ( $pending as $version ) {
			$allowed_pending_indexes = array_merge_recursive( $allowed_pending_indexes, self::indexes_for_version( $version ) );
		}
		foreach ( $missing_ix_present as $table => $names ) {
			$allowed = $allowed_pending_indexes[ $table ] ?? array();
			$remaining = array_values( array_diff( $names, $allowed ) );
			if ( array() === $remaining ) {
				unset( $missing_ix_present[ $table ] );
			} else {
				$missing_ix_present[ $table ] = $remaining;
			}
		}
		if ( array() !== $missing_ix_present ) {
			return $no;
		}

		// Verify cumulative schema for all applied migrations.
		// Use the latest applied version spec (specs are cumulative) to avoid false failures
		// when an earlier version spec is checked against a DB that legitimately contains later-applied tables.
		if ( array() !== $applied ) {
			$latest_applied = end( $applied );
			if ( ! self::verify_migration_spec( $latest_applied, $db ) ) {
				return $no;
			}
		}

		// If no migrations applied, this is only clean when there are no expected tables at all.
		if ( array() === $applied ) {
			// Fresh install baseline: no applied migrations but registry has pending.
			return array( 'ok' => true, 'reason' => 'clean_baseline_pending' );
		}

		return array( 'ok' => true, 'reason' => 'clean_pending_state' );
	}

	/**
	 * Narrow recovery plan for known partial states.
	 *
	 * @param array<string,mixed> $state
	 * @param list<string>        $pending
	 * @param list<string>        $applied
	 * @return array{eligible:bool,error:string,version:string,missing_tables:list<string>}
	 */
	private static function recovery_plan( array $state, array $pending, array $applied, string $current_version, \wpdb $db ): array {
		$blocked = array(
			'eligible'       => false,
			'error'          => 'Schema verification detected partial/inconsistent DDL; recovery is required before retry.',
			'version'        => '',
			'missing_tables' => array(),
		);

		$expected   = is_array( $state['expected_tables'] ?? null ) ? $state['expected_tables'] : array();
		$tables     = is_array( $state['tables'] ?? null ) ? $state['tables'] : array();
		$missing    = is_array( $state['missing_tables'] ?? null ) ? $state['missing_tables'] : array();
		$unexpected = is_array( $state['unexpected_tables'] ?? null ) ? $state['unexpected_tables'] : array();
		$missing_ix = is_array( $state['missing_indexes'] ?? null ) ? $state['missing_indexes'] : array();

		if ( $unexpected !== array() ) {
			return $blocked;
		}

		// --- 0.1.0 partial state: broker_profile exists, change_request missing ---
		if ( $applied === array() && self::BASELINE_VERSION === $current_version && ! empty( $pending ) && $pending[0] === Migration_0_1_0::VERSION ) {
			if ( $tables !== array( Migration_0_1_0::TABLE_BROKER_PROFILE ) ) {
				// fall through to blocked; may be a different partial state
			} elseif ( ! in_array( Migration_0_1_0::TABLE_PROFILE_CHANGE_REQUEST, $missing, true ) ) {
				// fall through
			} else {
				// All missing tables must be from not-yet-applied migrations (0.1.0 remaining + later pending).
				$allowed_missing = array();
				foreach ( $pending as $v ) { $allowed_missing = array_merge( $allowed_missing, self::tables_for_version( $v ) ); }
				$unknown_missing = array_values( array_diff( $missing, $allowed_missing ) );
				if ( array() !== $unknown_missing ) {
					return $blocked;
				}
				$present_missing_ix = $missing_ix;
				unset( $present_missing_ix[ Migration_0_1_0::TABLE_PROFILE_CHANGE_REQUEST ] );
				// Also allow missing indexes for later-migration tables that don't exist yet,
				// and indexes that later pending migrations will add to existing tables.
				foreach ( $pending as $v ) {
					if ( $v === Migration_0_1_0::VERSION ) { continue; }
					foreach ( self::tables_for_version( $v ) as $t ) { unset( $present_missing_ix[ $t ] ); }
					foreach ( self::indexes_for_version( $v ) as $table => $names ) {
						if ( ! isset( $present_missing_ix[ $table ] ) ) { continue; }
						$remaining = array_values( array_diff( $present_missing_ix[ $table ], $names ) );
						if ( array() === $remaining ) { unset( $present_missing_ix[ $table ] ); } else { $present_missing_ix[ $table ] = $remaining; }
					}
				}
				if ( array() !== $present_missing_ix ) {
					$blocked['error'] = 'Existing table has missing indexes; recovery blocked.';
					return $blocked;
				}
				$spec = Migration_0_1_0::expected_schema();
				$broker_spec = array( 'tables' => array( Migration_0_1_0::TABLE_BROKER_PROFILE => $spec['tables'][ Migration_0_1_0::TABLE_BROKER_PROFILE ] ?? array() ) );
				$verification = SchemaInspector::verify_against_spec( $broker_spec, $db );
				if ( empty( $verification['ok'] ) ) {
					$blocked['error'] = 'Existing nivas_broker_profile does not match expected schema; recovery blocked. Inspect schema and follow recovery runbook.';
					return $blocked;
				}
				$second = SchemaInspector::describe_table( Migration_0_1_0::TABLE_PROFILE_CHANGE_REQUEST, $db );
				$second_tables = is_array( $second['tables'] ?? null ) ? $second['tables'] : array();
				if ( in_array( Migration_0_1_0::TABLE_PROFILE_CHANGE_REQUEST, $second_tables, true ) ) {
					$blocked['error'] = 'Second table exists in unexpected state; recovery blocked.';
					return $blocked;
				}
				return array(
					'eligible'       => true,
					'error'          => '',
					'version'        => Migration_0_1_0::VERSION,
					'missing_tables' => array( Migration_0_1_0::TABLE_PROFILE_CHANGE_REQUEST ),
				);
			}
		}

		// --- 0.2.0 State B: listing exists/valid, revision missing; 0.1.0 fully applied ---
		if ( ! empty( $pending ) && $pending[0] === Migration_0_2_0::VERSION && $applied === array( Migration_0_1_0::VERSION ) && Migration_0_1_0::VERSION === $current_version ) {
			if ( $expected !== self::expected_tables() ) {
				return $blocked;
			}
			$expected_present = Migration_0_1_0::tables();
			$expected_present[] = Migration_0_2_0::TABLE_LISTING;
			sort( $expected_present );
			$sorted_tables = $tables;
			sort( $sorted_tables );
			if ( $sorted_tables !== $expected_present ) {
				return $blocked;
			}
			$allowed_missing = array( Migration_0_2_0::TABLE_LISTING_REVISION );
			foreach ( $pending as $v ) {
				if ( $v === Migration_0_2_0::VERSION ) { continue; }
				$allowed_missing = array_merge( $allowed_missing, self::tables_for_version( $v ) );
			}
			sort( $allowed_missing );
			$sorted_missing = $missing;
			sort( $sorted_missing );
			if ( $sorted_missing !== $allowed_missing ) {
				return $blocked;
			}
			$present_missing_ix = $missing_ix;
			unset( $present_missing_ix[ Migration_0_2_0::TABLE_LISTING_REVISION ] );
			// Allow missing indexes for later-pending migration tables (not yet created).
			foreach ( $pending as $v ) {
				if ( $v === Migration_0_2_0::VERSION ) { continue; }
				foreach ( self::tables_for_version( $v ) as $t ) { unset( $present_missing_ix[ $t ] ); }
				// Also allow indexes that later pending migrations will add to existing tables.
				foreach ( self::indexes_for_version( $v ) as $table => $names ) {
					if ( ! isset( $present_missing_ix[ $table ] ) ) { continue; }
					$remaining = array_values( array_diff( $present_missing_ix[ $table ], $names ) );
					if ( array() === $remaining ) { unset( $present_missing_ix[ $table ] ); } else { $present_missing_ix[ $table ] = $remaining; }
				}
			}
			if ( array() !== $present_missing_ix ) {
				$blocked['error'] = 'Existing tables have missing indexes; recovery blocked.';
				return $blocked;
			}

			// 0.1.0 schema must still verify exactly (listing table may also exist in this state).
			$spec01 = Migration_0_1_0::expected_schema();
			$verify01 = SchemaInspector::verify_against_spec( $spec01, $db );
			$allowed_unexpected = array( Migration_0_2_0::TABLE_LISTING );
			$bad_unexpected = array_values( array_diff( $verify01['unexpected_tables'], $allowed_unexpected ) );
			if ( ! $verify01['connected'] || ! empty( $verify01['missing_tables'] ) || ! empty( $bad_unexpected ) || ! empty( $verify01['mismatches'] ) ) {
				$blocked['error'] = 'Existing 0.1.0 schema does not match expected schema; recovery blocked.';
				return $blocked;
			}

			// Existing listing table must verify exactly.
			$spec = Migration_0_2_0::expected_schema();
			$listing_spec = array( 'tables' => array( Migration_0_2_0::TABLE_LISTING => $spec['tables'][ Migration_0_2_0::TABLE_LISTING ] ?? array() ) );
			$verification = SchemaInspector::verify_against_spec( $listing_spec, $db );
			if ( ! $verification['connected'] || ! empty( $verification['missing_tables'] ) || ! empty( $verification['mismatches'] ) ) {
				$blocked['error'] = 'Existing nivas_listing does not match expected schema; recovery blocked. Inspect schema and follow recovery runbook.';
				return $blocked;
			}

			$revision = SchemaInspector::describe_table( Migration_0_2_0::TABLE_LISTING_REVISION, $db );
			$revision_tables = is_array( $revision['tables'] ?? null ) ? $revision['tables'] : array();
			if ( in_array( Migration_0_2_0::TABLE_LISTING_REVISION, $revision_tables, true ) ) {
				$blocked['error'] = 'Second 0.2.0 table exists in unexpected state; recovery blocked.';
				return $blocked;
			}

			return array(
				'eligible'       => true,
				'error'          => '',
				'version'        => Migration_0_2_0::VERSION,
				'missing_tables' => array( Migration_0_2_0::TABLE_LISTING_REVISION ),
			);
		}

		// --- 0.3.0 partial state: 0.2.0 fully applied, 0.3.0 table/columns/index missing or partially applied ---
		if ( $pending === array( Migration_0_3_0::VERSION ) && $applied === array( Migration_0_1_0::VERSION, Migration_0_2_0::VERSION ) && Migration_0_2_0::VERSION === $current_version ) {
			if ( $expected !== self::expected_tables() ) {
				return $blocked;
			}

			$expected_present = array_merge( Migration_0_1_0::tables(), Migration_0_2_0::tables() );
			$has_verification = in_array( Migration_0_3_0::TABLE_EMAIL_VERIFICATION, $tables, true );
			if ( $has_verification ) {
				$expected_present[] = Migration_0_3_0::TABLE_EMAIL_VERIFICATION;
			}
			sort( $expected_present );
			$sorted_tables = $tables;
			sort( $sorted_tables );
			if ( $sorted_tables !== $expected_present ) {
				return $blocked;
			}

			$allowed_missing = array( Migration_0_3_0::TABLE_EMAIL_VERIFICATION );
			$unknown_missing = array_values( array_diff( $missing, $allowed_missing ) );
			if ( array() !== $unknown_missing ) {
				return $blocked;
			}

			// Only 0.3.0-introduced missing indexes on broker_profile (uq_broker_email) are allowed.
			$present_missing_ix = $missing_ix;
			unset( $present_missing_ix[ Migration_0_3_0::TABLE_EMAIL_VERIFICATION ] );
			$allowed_missing_ix = self::indexes_for_version( Migration_0_3_0::VERSION );
			foreach ( $present_missing_ix as $table => $names ) {
				$allowed = $allowed_missing_ix[ $table ] ?? array();
				$remaining = array_values( array_diff( $names, $allowed ) );
				if ( array() === $remaining ) {
					unset( $present_missing_ix[ $table ] );
				} else {
					$present_missing_ix[ $table ] = $remaining;
				}
			}
			if ( array() !== $present_missing_ix ) {
				$blocked['error'] = 'Existing tables have missing indexes outside 0.3.0 recovery scope; recovery blocked.';
				return $blocked;
			}

			// 0.1.0 and 0.2.0 tables (except broker_profile which may have approved 0.3.0 additions) must verify exactly.
			$spec02 = Migration_0_2_0::expected_schema();
			$base_tables = array( Migration_0_1_0::TABLE_PROFILE_CHANGE_REQUEST, Migration_0_2_0::TABLE_LISTING, Migration_0_2_0::TABLE_LISTING_REVISION );
			foreach ( $base_tables as $table_name ) {
				$table_spec = array( 'tables' => array( $table_name => $spec02['tables'][ $table_name ] ?? array() ) );
				$verification = SchemaInspector::verify_against_spec( $table_spec, $db );
				// unexpected_tables is ignored here because we verify one table at a time.
				if ( ! $verification['connected'] || ! empty( $verification['missing_tables'] ) || ! empty( $verification['mismatches'] ) ) {
					$blocked['error'] = 'Existing 0.1.0/0.2.0 schema does not match expected schema; recovery blocked.';
					return $blocked;
				}
			}

			// broker_profile must contain all 0.2.0 columns/indexes and match them; only known 0.3.0 additions allowed.
			$bp_spec_02 = $spec02['tables'][ Migration_0_1_0::TABLE_BROKER_PROFILE ] ?? array();
			$bp_spec_03 = Migration_0_3_0::expected_schema()['tables'][ Migration_0_1_0::TABLE_BROKER_PROFILE ] ?? array();
			$bp_actual = SchemaInspector::describe_table( Migration_0_1_0::TABLE_BROKER_PROFILE, $db );
			$bp_tables = is_array( $bp_actual['tables'] ?? null ) ? $bp_actual['tables'] : array();
			if ( ! in_array( Migration_0_1_0::TABLE_BROKER_PROFILE, $bp_tables, true ) ) {
				$blocked['error'] = 'Broker profile table missing; recovery blocked.';
				return $blocked;
			}
			$actual_cols = $bp_actual['columns'][ Migration_0_1_0::TABLE_BROKER_PROFILE ] ?? array();
			$expected_02_cols = $bp_spec_02['columns'] ?? array();
			$expected_03_cols = $bp_spec_03['columns'] ?? array();
			foreach ( $expected_02_cols as $name => $col_spec ) {
				if ( ! isset( $actual_cols[ $name ] ) ) {
					$blocked['error'] = 'Existing broker_profile is missing required 0.2.0 column; recovery blocked.';
					return $blocked;
				}
				$actual = $actual_cols[ $name ];
				if ( SchemaInspector::normalize_mysql_type( (string) ( $col_spec['type'] ?? '' ) ) !== SchemaInspector::normalize_mysql_type( (string) ( $actual['type'] ?? '' ) ) ) { $blocked['error'] = 'Existing broker_profile column type drift; recovery blocked.'; return $blocked; }
				if ( isset( $col_spec['nullable'] ) && (bool) $col_spec['nullable'] !== ( 'YES' === ( $actual['is_nullable'] ?? 'NO' ) ) ) { $blocked['error'] = 'Existing broker_profile nullability drift; recovery blocked.'; return $blocked; }
			}
			$allowed_extra_cols = array( 'email_verified_at', 'terms_accepted_at', 'terms_version' );
			foreach ( array_keys( $actual_cols ) as $name ) {
				if ( isset( $expected_02_cols[ $name ] ) ) { continue; }
				if ( ! in_array( $name, $allowed_extra_cols, true ) ) {
					$blocked['error'] = 'Existing broker_profile has unexpected column; recovery blocked.';
					return $blocked;
				}
				// If 0.3.0 column exists, it must match 0.3.0 spec.
				$col_spec = $expected_03_cols[ $name ] ?? null;
				if ( is_array( $col_spec ) ) {
					$actual = $actual_cols[ $name ];
					if ( SchemaInspector::normalize_mysql_type( (string) ( $col_spec['type'] ?? '' ) ) !== SchemaInspector::normalize_mysql_type( (string) ( $actual['type'] ?? '' ) ) ) { $blocked['error'] = 'Existing 0.3.0 broker_profile column type drift; recovery blocked.'; return $blocked; }
					if ( isset( $col_spec['nullable'] ) && (bool) $col_spec['nullable'] !== ( 'YES' === ( $actual['is_nullable'] ?? 'NO' ) ) ) { $blocked['error'] = 'Existing 0.3.0 broker_profile column nullability drift; recovery blocked.'; return $blocked; }
				}
			}
			// unique indexes: must include all 0.2.0 and may include only uq_broker_email extra.
			$actual_unique = $bp_actual['unique_indexes'][ Migration_0_1_0::TABLE_BROKER_PROFILE ] ?? array();
			foreach ( ( $bp_spec_02['unique_indexes'] ?? array() ) as $idx => $cols ) {
				if ( ! isset( $actual_unique[ $idx ] ) || array_values( $actual_unique[ $idx ] ) !== array_values( $cols ) ) {
					$blocked['error'] = 'Existing broker_profile unique indexes drift; recovery blocked.';
					return $blocked;
				}
			}
			foreach ( array_keys( $actual_unique ) as $idx ) {
				if ( isset( $bp_spec_02['unique_indexes'][ $idx ] ) ) { continue; }
				if ( $idx !== 'uq_broker_email' ) { $blocked['error'] = 'Existing broker_profile has unexpected unique index; recovery blocked.'; return $blocked; }
				if ( array_values( $actual_unique[ $idx ] ) !== array_values( $bp_spec_03['unique_indexes']['uq_broker_email'] ?? array() ) ) {
					$blocked['error'] = 'Existing uq_broker_email index does not match expected definition; recovery blocked.';
					return $blocked;
				}
			}

			// If verification table exists, it must verify exactly against 0.3.0 spec for that table.
			if ( $has_verification ) {
				$ev_spec = array( 'tables' => array( Migration_0_3_0::TABLE_EMAIL_VERIFICATION => Migration_0_3_0::expected_schema()['tables'][ Migration_0_3_0::TABLE_EMAIL_VERIFICATION ] ?? array() ) );
				$ev_verify = SchemaInspector::verify_against_spec( $ev_spec, $db );
				// unexpected_tables is ignored because we verify one table at a time.
				if ( ! $ev_verify['connected'] || ! empty( $ev_verify['missing_tables'] ) || ! empty( $ev_verify['mismatches'] ) ) {
					$blocked['error'] = 'Existing nivas_broker_email_verification does not match expected schema; recovery blocked.';
					return $blocked;
				}
			}

			// If uq_broker_email is missing, block on duplicate emails.
			$delta = Migration_0_3_0::broker_profile_delta( $db );
			if ( $delta['missing_index'] ) {
				$dupes = Migration_0_3_0::duplicate_broker_emails( $db );
				if ( array() !== $dupes ) {
					$blocked['error'] = 'Duplicate broker emails detected; cannot add uq_broker_email safely. Resolve data manually.';
					return $blocked;
				}
			}

			// Must actually need recovery (not fully applied) - but fully applied would not be partial.
			$needs_recovery = ( ! $has_verification ) || array() !== $delta['missing_columns'] || $delta['missing_index'];
			if ( ! $needs_recovery ) {
				return $blocked;
			}

			return array(
				'eligible'       => true,
				'error'          => '',
				'version'        => Migration_0_3_0::VERSION,
				'missing_tables' => $has_verification ? array() : array( Migration_0_3_0::TABLE_EMAIL_VERIFICATION ),
			);
		}

		return $blocked;
	}

	/**
	 * Execute owner-approved partial recovery for a known state.
	 *
	 * @param array<string,callable> $registry
	 * @param list<string>           $applied
	 * @param array{eligible:bool,error:string,version:string,missing_tables:list<string>} $recovery
	 * @return array{status:string,current_version:string,applied:list<string>,migration_count:int,error:string|null}
	 */
	private static function run_recovery( \wpdb $db, array $registry, array $applied, string $current_version, array $recovery ): array {
		$version = $recovery['version'];
		$supported = array( Migration_0_1_0::VERSION, Migration_0_2_0::VERSION, Migration_0_3_0::VERSION );
		if ( ! in_array( $version, $supported, true ) ) {
			return array(
				'status'          => 'error',
				'current_version' => $current_version,
				'applied'         => array(),
				'migration_count' => count( $registry ),
				'error'           => 'Unsupported recovery version.',
			);
		}

		// Re-verify preconditions immediately before DDL.
		$pre_state = self::schema_state( $db );
		$pending = array_values( array_diff( array_keys( $registry ), $applied ) );
		$plan = self::recovery_plan( $pre_state, $pending, $applied, $current_version, $db );
		if ( ! $plan['eligible'] || $plan['version'] !== $version ) {
			return array(
				'status'          => 'error',
				'current_version' => $current_version,
				'applied'         => array(),
				'migration_count' => count( $registry ),
				'error'           => $plan['eligible'] ? 'Recovery plan changed before execution.' : $plan['error'],
			);
		}

		if ( Migration_0_1_0::VERSION === $version ) {
			$result = Migration_0_1_0::apply_missing( $db, $plan['missing_tables'] );
		} elseif ( Migration_0_2_0::VERSION === $version ) {
			$result = Migration_0_2_0::apply_missing( $db, $plan['missing_tables'] );
		} else {
			$result = Migration_0_3_0::apply( $db ); // idempotent, checks missing objects only
		}

		$post_state = self::schema_state( $db );
		$applied_after = array_merge( $applied, array( $version ) );
		$verified = self::verify_expected_for_versions( $applied_after, $post_state ) && self::verify_migration_spec( $version, $db );

		if ( ! $result['ok'] || ! $verified ) {
			return array(
				'status'          => 'error',
				'current_version' => $current_version,
				'applied'         => array(),
				'migration_count' => count( $registry ),
				'error'           => 'Recovery failed post-verification; schema may be partially applied. Inspect schema and follow recovery runbook. Stage: ' . $result['stage'],
			);
		}

		$applied[] = $version;
		update_option( self::VERSION_OPTION, $version, false );
		update_option( self::HISTORY_OPTION, $applied, false );

		return array(
			'status'          => 'ok',
			'current_version' => $version,
			'applied'         => array( $version ),
			'migration_count' => count( $registry ),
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
		$state          = self::schema_state();
		$tables_created = $state['connected']
			? count( array_intersect( self::expected_tables(), $state['tables'] ) )
			: 0;

		return array(
			'current_version'  => (string) get_option( self::VERSION_OPTION, self::BASELINE_VERSION ),
			'applied_count'    => count( self::get_applied() ),
			'registered_count' => count( self::registry() ),
			'tables_created'   => $tables_created,
		);
	}
}
