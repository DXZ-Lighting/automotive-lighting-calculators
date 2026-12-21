<?php
/**
 * Page-scoped template. The page content is editable by administrators; this
 * template deliberately avoids the theme's second KSES pass, which removes
 * form controls, inline calculation code and WebApplication JSON-LD.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }
get_header();
?>
<main id="page-content" class="container page-standard-content dxz-eng-page" style="padding: 40px 0; min-height: 50vh;">
<?php
while ( have_posts() ) :
    the_post();
    ?>
    <article id="post-<?php the_ID(); ?>" <?php post_class(); ?>>
        <header class="entry-header">
            <h1 class="entry-title"><?php the_title(); ?></h1>
        </header>
        <div class="entry-content dxz-eng-entry">
            <?php echo do_blocks( get_the_content() ); ?>
        </div>
    </article>
    <?php
endwhile;
?>
</main>
<?php
$schema_file = DXZ_ENG_DIR . 'data/schema.json';
$schema = is_readable( $schema_file ) ? json_decode( file_get_contents( $schema_file ), true ) : null;
if ( is_array( $schema ) ) {
    echo "\n<script type=\"application/ld+json\">" . wp_json_encode( $schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . '</script>' . "\n";
}
get_footer();
