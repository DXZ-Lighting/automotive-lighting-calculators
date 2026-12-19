<?php
/**
 * Plugin Name: DXZ Engineering Calculators
 * Description: DXZ page integration for the six browser calculators (beam reach and illuminance, DC voltage drop, LED amp draw, LED beam spread, light bar power, excavator lighting) and for the public light measurement database's Dataset JSON-LD. Loads versioned local assets only on the calculator page and owns its output template.
 * Version: 2.0.0
 * Author: DXZ
 * Requires at least: 6.0
 * Requires PHP: 7.4
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }
define( 'DXZ_ENG_VERSION', '2.0.0' );
define( 'DXZ_ENG_DIR', plugin_dir_path( __FILE__ ) );
define( 'DXZ_ENG_URI', plugin_dir_url( __FILE__ ) );

function dxz_eng_is_page() {
    return is_page( 6465 );
}

add_action( 'wp_enqueue_scripts', function () {
    if ( ! dxz_eng_is_page() ) { return; }
    $css    = DXZ_ENG_DIR . 'assets/engineering-tools.css';
    $engine = DXZ_ENG_DIR . 'assets/engine.js';
    $js     = DXZ_ENG_DIR . 'assets/engineering-tools.js';
    if ( is_readable( $css ) ) {
        wp_enqueue_style( 'dxz-engineering-tools', DXZ_ENG_URI . 'assets/engineering-tools.css', array(), (string) filemtime( $css ) );
    }
    if ( is_readable( $engine ) ) {
        wp_enqueue_script( 'dxz-engineering-engine', DXZ_ENG_URI . 'assets/engine.js', array(), (string) filemtime( $engine ), true );
    }
    if ( is_readable( $js ) ) {
        wp_enqueue_script( 'dxz-engineering-tools', DXZ_ENG_URI . 'assets/engineering-tools.js', array( 'dxz-engineering-engine' ), (string) filemtime( $js ), true );
    }
} );

add_filter( 'template_include', function ( $template ) {
    if ( ! dxz_eng_is_page() ) { return $template; }
    $custom = DXZ_ENG_DIR . 'templates/engineering-tools.php';
    return is_readable( $custom ) ? $custom : $template;
}, 99 );

/**
 * Dataset JSON-LD for the public light measurement database page. The schema is
 * shipped with the plugin (data/dataset-schema.json) so the markup is a single
 * server-side block even if the page editor strips custom script tags.
 */
function dxz_eng_is_dataset_page() {
    return is_page( 'led-light-measurement-database' );
}

add_action( 'wp_head', function () {
    if ( ! dxz_eng_is_dataset_page() ) { return; }
    $file = DXZ_ENG_DIR . 'data/dataset-schema.json';
    if ( ! is_readable( $file ) ) { return; }
    $schema = json_decode( (string) file_get_contents( $file ), true );
    if ( ! is_array( $schema ) ) { return; }
    $json = wp_json_encode( $schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
    if ( false === $json ) { return; }
    echo "<script type=\"application/ld+json\" id=\"dxz-dataset-schema\">\n" . $json . "\n</script>\n";
}, 20 );
