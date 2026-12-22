<?php
/**
 * Audit logging contract for a future phase.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Security;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Interface only. No audit table or business audit rules are implemented in Phase 26.
 */
interface AuditLogger {

	/**
	 * Record a redacted audit event.
	 *
	 * @param string               $event   Stable event identifier.
	 * @param array<string, mixed> $context Non-sensitive event context.
	 */
	public function record( string $event, array $context = array() ): void;
}
