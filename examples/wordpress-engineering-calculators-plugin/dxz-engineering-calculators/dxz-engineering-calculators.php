<?php
/**
 * Plugin Name: DXZ Engineering Calculators
 * Description: Embeddable six-tool LED lighting and DC power calculators ([dxz_calculator] shortcode for any WordPress site), DXZ page integration (page 6465), and Dataset JSON-LD plus interactive table assets for the public light measurement database page.
 * Version: 2.1.3
 * Author: DXZ Lighting
 * Author URI: https://dxzchina.com/
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }
define( 'DXZ_ENG_VERSION', '2.1.3' );
define( 'DXZ_ENG_DIR', plugin_dir_path( __FILE__ ) );
define( 'DXZ_ENG_URI', plugin_dir_url( __FILE__ ) );
define( 'DXZ_ENG_EMBED_ORIGIN', 'https://dxz-lighting.github.io' );
define( 'DXZ_ENG_EMBED_URL', DXZ_ENG_EMBED_ORIGIN . '/automotive-lighting-calculators/examples/embed.html' );
define( 'DXZ_ENG_OFFICIAL_URL', 'https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/' );

$GLOBALS['dxz_eng_shortcode_used'] = false;

function dxz_eng_is_page() {
    return is_page( 6465 );
}

function dxz_eng_is_dataset_page() {
    return is_page( 'led-light-measurement-database' );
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

add_action( 'wp_enqueue_scripts', function () {
    if ( ! dxz_eng_is_dataset_page() ) { return; }
    $css = DXZ_ENG_DIR . 'assets/measurement-database.css';
    $js  = DXZ_ENG_DIR . 'assets/measurement-database.js';
    if ( is_readable( $css ) ) {
        wp_enqueue_style( 'dxz-measurement-db', DXZ_ENG_URI . 'assets/measurement-database.css', array(), (string) filemtime( $css ) );
    }
    if ( is_readable( $js ) ) {
        wp_enqueue_script( 'dxz-measurement-db', DXZ_ENG_URI . 'assets/measurement-database.js', array(), (string) filemtime( $js ), true );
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
add_action( 'wp_head', function () {
    if ( ! dxz_eng_is_dataset_page() ) { return; }
    $file = DXZ_ENG_DIR . 'data/dataset-schema.json';
    if ( ! is_readable( $file ) ) { return; }
    $schema = json_decode( (string) file_get_contents( $file ), true );
    if ( ! is_array( $schema ) ) { return; }
    $json = wp_json_encode( $schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
    if ( false === $json ) { return; }
    echo "<script type=\"application/ld+json\" id=\"dxz-dataset-schema\">\n" . $json . "\n</script>\n";
    $faq_file = DXZ_ENG_DIR . 'data/dataset-faq-schema.json';
    if ( is_readable( $faq_file ) ) {
        $faq_schema = json_decode( (string) file_get_contents( $faq_file ), true );
        if ( is_array( $faq_schema ) ) {
            $faq_json = wp_json_encode( $faq_schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
            if ( false !== $faq_json ) {
                echo "<script type=\"application/ld+json\" id=\"dxz-dataset-faq-schema\">\n" . $faq_json . "\n</script>\n";
            }
        }
    }
}, 20 );

/**
 * Shortcodes usable on any WordPress site:
 * [dxz_calculator tool="voltage-drop" theme="light" height="1320" max_width="760" attribution="yes"]
 * Alias: [dxz_lighting_calculator ...]
 */
function dxz_eng_render_calculator_shortcode( $atts ) {
    $tools = array(
        'voltage-drop'    => array( 'label' => 'LED Voltage Drop',    'height' => 1320 ),
        'amp-draw'        => array( 'label' => 'LED Amp Draw',        'height' => 1180 ),
        'candela-lux'     => array( 'label' => 'Candela to Lux',      'height' => 1180 ),
        'beam-spread'     => array( 'label' => 'LED Beam Spread',     'height' => 1180 ),
        'light-bar-power' => array( 'label' => 'LED Light Bar Power', 'height' => 1180 ),
        'excavator'       => array( 'label' => 'Excavator Lighting',  'height' => 1620 ),
    );
    $aliases = array(
        'led-voltage-drop'    => 'voltage-drop',
        'voltage_drop'        => 'voltage-drop',
        'led-amp-draw'        => 'amp-draw',
        'amp_draw'            => 'amp-draw',
        'candela-to-lux'      => 'candela-lux',
        'led-beam-spread'     => 'beam-spread',
        'led-light-bar-power' => 'light-bar-power',
        'light_bar_power'     => 'light-bar-power',
        'excavator-lighting'  => 'excavator',
    );
    $atts = shortcode_atts(
        array(
            'tool'        => 'voltage-drop',
            'theme'       => 'light',
            'height'      => '',
            'max_width'   => '760',
            'attribution' => 'yes',
        ),
        $atts,
        'dxz_calculator'
    );

    $requested = strtolower( trim( (string) $atts['tool'] ) );
    if ( isset( $tools[ $requested ] ) ) {
        $tool = $requested;
    } elseif ( isset( $aliases[ $requested ] ) ) {
        $tool = $aliases[ $requested ];
    } else {
        $tool = 'voltage-drop';
    }

    $theme = strtolower( trim( (string) $atts['theme'] ) );
    if ( ! in_array( $theme, array( 'light', 'dark', 'auto' ), true ) ) {
        $theme = 'light';
    }

    $height = absint( $atts['height'] );
    if ( ! $height ) {
        $height = $tools[ $tool ]['height'];
    }
    $height = max( 300, min( 3000, $height ) );

    $max_width = absint( $atts['max_width'] );
    if ( ! $max_width ) {
        $max_width = 760;
    }
    $max_width = max( 280, min( 1400, $max_width ) );

    $show_attribution = ! in_array( strtolower( trim( (string) $atts['attribution'] ) ), array( 'no', '0', 'false', 'off' ), true );

    $src = add_query_arg(
        array(
            'tool'  => $tool,
            'theme' => $theme,
        ),
        DXZ_ENG_EMBED_URL
    );
    $title = $tools[ $tool ]['label'] . ' calculator by DXZ Lighting';

    $GLOBALS['dxz_eng_shortcode_used'] = true;

    $html  = '<div class="dxz-calc-embed-wrap">';
    $html .= sprintf(
        '<iframe src="%1$s" title="%2$s" data-dxz-embed="%3$s" style="width:100%%;max-width:%4$dpx;height:%5$dpx;border:0;border-radius:12px" loading="lazy"></iframe>',
        esc_url( $src ),
        esc_attr( $title ),
        esc_attr( $tool ),
        $max_width,
        $height
    );
    if ( $show_attribution ) {
        $html .= sprintf(
            '<p class="dxz-calc-credit"><small>Calculator by <a href="%1$s" rel="noopener">DXZ Lighting</a></small></p>',
            esc_url( DXZ_ENG_OFFICIAL_URL )
        );
    }
    $html .= '</div>';

    return $html;
}
add_shortcode( 'dxz_calculator', 'dxz_eng_render_calculator_shortcode' );
add_shortcode( 'dxz_lighting_calculator', 'dxz_eng_render_calculator_shortcode' );

add_action( 'wp_footer', function () {
    if ( empty( $GLOBALS['dxz_eng_shortcode_used'] ) ) { return; }
    ?>
<script>
(function(){
  if (window.__dxzEmbedResizeBound) return;
  window.__dxzEmbedResizeBound = true;
  window.addEventListener('message', function(event){
    if (event.origin !== 'https://dxz-lighting.github.io') return;
    var data = event.data;
    if (!data || data.type !== 'dxz-embed-height') return;
    var h = Number(data.height);
    if (!isFinite(h)) return;
    h = Math.max(300, Math.min(3000, Math.ceil(h)));
    var frames = document.querySelectorAll('iframe[data-dxz-embed]');
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === event.source) {
        frames[i].style.height = h + 'px';
        break;
      }
    }
  });
})();
</script>
    <?php
}, 30 );
