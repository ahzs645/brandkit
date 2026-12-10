<?php
/**
 * Plugin Name: Brandkit Downloads
 * Description: Import a brand kit and publish selected files with the Brand kit download block.
 * Version: 1.2.0
 * Requires at least: 6.5
 * Requires PHP: 8.1
 * Text Domain: brandkit-downloads
 */

namespace Brandkit\Downloads;

defined( 'ABSPATH' ) || exit;
const VERSION = '1.2.0';

require_once __DIR__ . '/library.php';
require_once __DIR__ . '/previews.php';
require_once __DIR__ . '/admin.php';

add_action( 'init', function () {
    $options = array( 'public' => false, 'rewrite' => false, 'query_var' => false, 'supports' => array( 'title' ), 'can_export' => false );
    register_post_type( 'bkdl_kit', array_merge( $options, array( 'label' => 'Brand kits' ) ) );
    register_post_type( 'bkdl_file', array_merge( $options, array( 'label' => 'Brand kit files' ) ) );
    register_post_type( 'bkdl_preview', array_merge( $options, array( 'label' => 'Brand kit preview pages' ) ) );
    wp_register_script( 'bkdl-viewer', plugins_url( 'block/viewer.js', __FILE__ ), array(), VERSION, true );
    register_block_type( __DIR__ . '/block', array( 'render_callback' => __NAMESPACE__ . '\\render_download' ) );
} );

add_action( 'enqueue_block_editor_assets', function () {
    wp_localize_script( 'brandkit-download-editor-script', 'bkdlEditor', array(
        'url' => add_query_arg( array( 'action' => 'bkdl_editor_file', '_ajax_nonce' => wp_create_nonce( 'bkdl_editor_file' ) ), admin_url( 'admin-ajax.php' ) ),
    ) );
} );

add_action( 'wp_ajax_bkdl_editor_file', function () {
    check_ajax_referer( 'bkdl_editor_file' );
    if ( ! current_user_can( 'edit_posts' ) && ! current_user_can( 'edit_pages' ) ) {
        unavailable();
    }
    $id = absint( $_GET['id'] ?? 0 );
    if ( isset( $_GET['brandkit_preview'] ) ) {
        send_preview( $id, $_GET['brandkit_preview'] );
    }
    send_file( $id );
} );

add_action( 'rest_api_init', function () {
    register_rest_route( 'brandkit-downloads/v1', '/kits', array(
        'methods'             => 'GET',
        'permission_callback' => static fn() => current_user_can( 'edit_posts' ) || current_user_can( 'edit_pages' ),
        'callback'            => static fn() => rest_ensure_response( list_kits() ),
    ) );
} );

function render_download( $attrs, $content, $block ) {
    $id = absint( $attrs['assetId'] ?? 0 );
    $item = asset_info( $id );
    $post_id = $block->context['postId'] ?? get_the_ID();
    $permalink = $post_id ? get_permalink( $post_id ) : false;
    if ( ! $item || ! $permalink ) {
        return '';
    }
    $title = trim( $attrs['title'] ?? '' ) ?: $item['title'];
    $label = trim( $attrs['label'] ?? '' ) ?: 'Download';
    $description = trim( $attrs['description'] ?? '' );
    $type = strtoupper( pathinfo( $item['filename'], PATHINFO_EXTENSION ) );
    $url = add_query_arg( 'brandkit_download', $id, $permalink );
    $tools = file_controls( $item );
    $mode = $attrs['preview'] ?? 'off';
    $pages = $tools['kind'] && in_array( $mode, array( 'button', 'open' ), true ) ? count( preview_pages( $id ) ) : 0;
    $offer_copy = $tools['copyLabel'] && ! empty( $attrs['showCopy'] );
    $panel_id = wp_unique_id( 'bkdl-preview-' );
    ob_start();
    ?>
    <div <?php echo get_block_wrapper_attributes( array( 'class' => 'bkdl-download' ) ); ?>
        data-bkdl-kind="<?php echo esc_attr( $tools['kind'] ); ?>" data-bkdl-ext="<?php echo esc_attr( strtolower( $type ) ); ?>"
        data-bkdl-pages="<?php echo esc_attr( $pages ); ?>">
        <div class="bkdl-copy">
            <strong class="bkdl-title"><?php echo esc_html( $title ); ?></strong>
            <?php if ( $description ) : ?><p class="bkdl-description"><?php echo esc_html( $description ); ?></p><?php endif; ?>
            <span class="bkdl-meta"><?php echo esc_html( $type . ' · ' . size_format( $item['bytes'], 1 ) ); ?></span>
        </div>
        <div class="bkdl-actions">
            <?php if ( $pages ) : ?>
                <button hidden class="bkdl-secondary" type="button" data-bkdl-preview="<?php echo esc_attr( $mode ); ?>"
                    aria-expanded="false" aria-controls="<?php echo esc_attr( $panel_id ); ?>">Preview</button>
            <?php endif; ?>
            <?php if ( $offer_copy ) : ?>
                <button hidden class="bkdl-secondary" type="button" data-bkdl-copy><?php echo esc_html( $tools['copyLabel'] ); ?></button>
            <?php endif; ?>
            <a class="bkdl-link" href="<?php echo esc_url( $url ); ?>" download="<?php echo esc_attr( $item['filename'] ); ?>"
               aria-label="<?php echo esc_attr( $label . ' — ' . $title . ' (' . $type . ')' ); ?>">
                <span aria-hidden="true">↓</span> <?php echo esc_html( $label ); ?>
            </a>
        </div>
        <?php if ( $pages ) : ?>
            <div hidden class="bkdl-preview" id="<?php echo esc_attr( $panel_id ); ?>" role="region" aria-label="<?php echo esc_attr( $title . ' preview' ); ?>"></div>
        <?php endif; ?>
        <?php if ( $offer_copy ) : ?><span class="bkdl-feedback" role="status"></span><?php endif; ?>
    </div>
    <?php
    return ob_get_clean();
}

/** An old link stops working when its block is removed or the host page becomes inaccessible. */
function blocks_offer_asset( $blocks, $id, &$seen, $preview = false ) {
    foreach ( $blocks as $block ) {
        if ( 'brandkit/download' === $block['blockName'] && $id === absint( $block['attrs']['assetId'] ?? 0 )
            && ( ! $preview || in_array( $block['attrs']['preview'] ?? 'off', array( 'button', 'open' ), true ) ) ) {
            return true;
        }
        if ( 'core/block' === $block['blockName'] ) {
            $ref = absint( $block['attrs']['ref'] ?? 0 );
            if ( $ref && ! isset( $seen[ $ref ] ) ) {
                $seen[ $ref ] = true;
                $pattern = get_post( $ref );
                if ( $pattern && 'wp_block' === $pattern->post_type && 'publish' === $pattern->post_status
                    && ! post_password_required( $pattern ) && blocks_offer_asset( parse_blocks( $pattern->post_content ), $id, $seen, $preview ) ) {
                    return true;
                }
            }
        }
        if ( ! empty( $block['innerBlocks'] ) && blocks_offer_asset( $block['innerBlocks'], $id, $seen, $preview ) ) {
            return true;
        }
    }
    return false;
}

function unavailable() {
    nocache_headers();
    wp_die( 'This download is unavailable.', 'Download unavailable', array( 'response' => 404 ) );
}

add_action( 'template_redirect', function () {
    if ( ! isset( $_GET['brandkit_download'] ) ) {
        return;
    }
    $id = filter_var( $_GET['brandkit_download'], FILTER_VALIDATE_INT, array( 'options' => array( 'min_range' => 1 ) ) );
    $post = get_queried_object();
    if ( ! $id || ! is_singular() || ! ( $post instanceof \WP_Post ) || post_password_required( $post ) ) {
        unavailable();
    }
    $public = is_post_publicly_viewable( $post );
    $private = 'private' === $post->post_status && current_user_can( 'read_post', $post->ID );
    $preview = is_preview() && current_user_can( 'edit_post', $post->ID );
    $seen = array();
    $wants_preview = isset( $_GET['brandkit_preview'] );
    if ( ! ( $public || $private || $preview ) || ! blocks_offer_asset( parse_blocks( $post->post_content ), $id, $seen, $wants_preview ) ) {
        unavailable();
    }
    if ( $wants_preview ) {
        send_preview( $id, $_GET['brandkit_preview'] );
    }
    send_file( $id );
}, 99 );

function send_file( $id ) {
    $item = asset_info( $id );
    $parts = $item ? get_post_meta( $id, '_bkdl_bytes', false ) : array();
    if ( ! $parts ) {
        unavailable();
    }
    nocache_headers();
    header( 'Content-Type: application/octet-stream' );
    header( 'X-Content-Type-Options: nosniff' );
    header( "Content-Security-Policy: sandbox; default-src 'none'" );
    $ascii = preg_replace( '/[^A-Za-z0-9._-]/', '_', $item['filename'] );
    header( 'Content-Disposition: attachment; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode( $item['filename'] ) );
    header( 'Content-Length: ' . $item['bytes'] );
    if ( 'HEAD' !== ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) ) {
        foreach ( $parts as $part ) {
            echo base64_decode( $part );
        }
    }
    exit;
}
