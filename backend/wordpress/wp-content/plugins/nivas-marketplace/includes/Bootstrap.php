<?php
/**
 * Plugin bootstrap.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Wires the foundation modules once WordPress has loaded all plugins.
 */
final class Bootstrap {

	private static bool $initialized = false;

	/**
	 * Register foundation hooks. No business rules are loaded here.
	 */
	public static function init(): void {
		if ( self::$initialized ) {
			return;
		}

		self::$initialized = true;

		Config\Capabilities::register_hooks();
		REST\RestRegistrar::register_hooks();
		Admin\HealthPage::register_hooks();
		Admin\ListingReviewPage::register_hooks();
		Admin\Notices::register_hooks();
	}
}
