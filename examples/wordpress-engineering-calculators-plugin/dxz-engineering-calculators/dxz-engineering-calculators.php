<?php
/**
 * Plugin Name: DXZ Engineering Calculators
 * Description: DXZ page-scoped integration for the throw-distance and DC voltage-drop calculators. Loads versioned local assets only on page 6465 and owns its output template.
 * Version: 1.0.0
 * Author: DXZ
 * Requires at least: 6.0
 * Requires PHP: 7.4
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }
define( 'DXZ_ENG_VERSION', '1.0.0' );
define( 'DXZ_ENG_DIR', plugin_dir_path( __FILE__ ) );
define( 'DXZ_ENG_URI', plugin_dir_url( __FILE__ ) );

function dxz_eng_is_page() {
    return is_page( 6465 );
}

add_action( 'wp_enqueue_scripts', function () {
    if ( ! dxz_eng_is_page() ) { return; }
    $css = DXZ_ENG_DIR . 'assets/engineering-tools.css';
    $js  = DXZ_ENG_DIR . 'assets/engineering-tools.js';
    if ( is_readable( $css ) ) {
        wp_enqueue_style( 'dxz-engineering-tools', DXZ_ENG_URI . 'assets/engineering-tools.css', array(), (string) filemtime( $css ) );
    }
    if ( is_readable( $js ) ) {
        wp_enqueue_script( 'dxz-engineering-tools', DXZ_ENG_URI . 'assets/engineering-tools.js', array(), (string) filemtime( $js ), true );
    }
} );

add_filter( 'template_include', function ( $template ) {
    if ( ! dxz_eng_is_page() ) { return $template; }
    $custom = DXZ_ENG_DIR . 'templates/engineering-tools.php';
    return is_readable( $custom ) ? $custom : $template;
}, 99 );
