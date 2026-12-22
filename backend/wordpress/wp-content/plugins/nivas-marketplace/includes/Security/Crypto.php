<?php
/**
 * Field encryption availability check for a future phase.
 *
 * @package Nivas\Marketplace
 */

namespace Nivas\Marketplace\Security;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Foundation placeholder. No keys, ciphertext, or sensitive data handling
 * is implemented until an approved key-management design exists.
 */
final class Crypto {

	public static function is_available(): bool {
		return extension_loaded( 'openssl' );
	}
}
