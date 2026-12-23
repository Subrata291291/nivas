<?php
/**
 * Role and capability skeleton.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Config;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers foundation roles and capabilities. No business access rules are enforced yet.
 */
final class Capabilities {

	public const ROLES = array(
		'nivas_buyer'  => 'Nivas Buyer',
		'nivas_seller' => 'Nivas Seller',
		'nivas_broker' => 'Nivas Broker',
		'nivas_ops'    => 'Nivas Operations',
		'nivas_auditor'=> 'Nivas Auditor',
	);

	/**
	 * Foundation capability => roles granted the capability.
	 *
	 * @var array<string, list<string>>
	 */
	public const CAPABILITIES = array(
		'nivas_access_admin_health'          => array( 'administrator' ),
		'nivas_use_rest_api'                 => array( 'administrator', 'nivas_ops' ),
		'nivas_manage_platform'              => array( 'administrator', 'nivas_ops' ),
		'nivas_review_broker_profile_changes' => array( 'administrator' ),
		'nivas_review_listings'              => array( 'administrator' ),
		'nivas_audit_view'                   => array( 'administrator', 'nivas_auditor' ),
		'nivas_view_own_account'             => array( 'administrator', 'nivas_buyer', 'nivas_seller', 'nivas_broker', 'nivas_ops' ),
		'nivas_manage_own_account'           => array( 'administrator', 'nivas_buyer', 'nivas_seller', 'nivas_broker' ),
	);

	public static function register_hooks(): void {
		add_action( 'init', array( self::class, 'register' ) );
	}

	/**
	 * Idempotent role and capability registration.
	 */
	public static function register(): void {
		foreach ( self::ROLES as $slug => $display_name ) {
			if ( null === get_role( $slug ) ) {
				add_role( $slug, $display_name, array( 'read' => true ) );
			}
		}

		foreach ( self::CAPABILITIES as $capability => $roles ) {
			foreach ( $roles as $role_slug ) {
				$role = get_role( $role_slug );

				if ( $role instanceof \WP_Role && ! $role->has_cap( $capability ) ) {
					$role->add_cap( $capability );
				}
			}
		}
	}

	/**
	 * Remove plugin roles on uninstall only (never on deactivation).
	 */
	public static function remove_roles(): void {
		foreach ( array_keys( self::ROLES ) as $slug ) {
			remove_role( $slug );
		}
	}

	/**
	 * Server-side capability check for the current request user.
	 */
	public static function current_user_can( string $capability ): bool {
		return current_user_can( $capability );
	}
}
