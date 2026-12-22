<?php
/**
 * Uninstall cleanup.
 *
 * Removes plugin metadata and foundation roles only. Never drops the separate
 * nivas_marketplace database, its tables, or WordPress core data.
 *
 * @package Nivas\Marketplace
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( 'nivas_marketplace_db_version' );
delete_option( 'nivas_marketplace_migrations' );
delete_option( 'nivas_marketplace_activation_status' );
delete_option( 'nivas_marketplace_activated_at' );

remove_role( 'nivas_buyer' );
remove_role( 'nivas_seller' );
remove_role( 'nivas_broker' );
remove_role( 'nivas_ops' );
remove_role( 'nivas_auditor' );
