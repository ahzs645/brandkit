<?php
namespace Brandkit\Downloads;

defined( 'ABSPATH' ) || exit;

add_action( 'admin_menu', function () {
    add_media_page( 'Brand kits', 'Brand kits', 'manage_options', 'brandkit-downloads', __NAMESPACE__ . '\\admin_page' );
} );

add_action( 'admin_enqueue_scripts', function ( $hook ) {
    if ( 'media_page_brandkit-downloads' === $hook ) {
        wp_enqueue_style( 'bkdl-admin', plugins_url( 'admin.css', __FILE__ ), array(), VERSION );
        wp_enqueue_script( 'bkdl-viewer' );
    }
} );

add_action( 'wp_ajax_bkdl_import', function () {
    if ( ! current_user_can( 'manage_options' ) || ! check_ajax_referer( 'bkdl_import', '_ajax_nonce', false ) ) {
        wp_send_json_error( array( 'message' => 'Sign in as an administrator and reload Brand kits.' ), 403 );
    }
    $file = $_FILES['bundle'] ?? array();
    if ( UPLOAD_ERR_OK !== ( $file['error'] ?? null ) || ! is_uploaded_file( $file['tmp_name'] ) ) {
        wp_send_json_error( array( 'message' => 'The upload did not finish. Check the site upload limit.' ), 400 );
    }
    try {
        $id = import_selection( $file['tmp_name'] );
    } catch ( \Throwable $error ) {
        wp_send_json_error( array( 'message' => $error instanceof \RuntimeException ? $error->getMessage() : 'The kit could not be imported.' ), 400 );
    }
    wp_send_json_success( array( 'id' => $id ), 201 );
} );

add_action( 'wp_ajax_bkdl_save_previews', function () {
    if ( ! current_user_can( 'manage_options' ) || ! check_ajax_referer( 'bkdl_prepare', '_ajax_nonce', false ) ) {
        wp_send_json_error( array( 'message' => 'Sign in as an administrator and reload Brand kits.' ), 403 );
    }
    $file = $_FILES['bundle'] ?? array();
    if ( UPLOAD_ERR_OK !== ( $file['error'] ?? null ) || ! is_uploaded_file( $file['tmp_name'] ) ) {
        wp_send_json_error( array( 'message' => 'The preview upload did not finish. Check the site upload limit.' ), 400 );
    }
    try {
        $pages = store_previews( absint( $_POST['id'] ?? 0 ), $file['tmp_name'] );
    } catch ( \Throwable $error ) {
        wp_send_json_error( array( 'message' => $error instanceof \RuntimeException ? $error->getMessage() : 'WordPress could not save the preview.' ), 400 );
    }
    wp_send_json_success( array( 'pages' => $pages ) );
} );

// Archived kits retain their files and block references. Restoring one re-enables its downloads.
add_action( 'admin_post_bkdl_visibility', function () {
    if ( ! current_user_can( 'manage_options' ) ) {
        wp_die( 'Administrator access is required.', '', array( 'response' => 403 ) );
    }
    $id = absint( $_POST['kit'] ?? 0 );
    check_admin_referer( 'bkdl_visibility_' . $id );
    $post = get_post( $id );
    $state = $_POST['state'] ?? '';
    if ( ! $post || 'bkdl_kit' !== $post->post_type || ! in_array( $state, array( 'private', 'draft' ), true )
        || ! get_post_meta( $id, '_bkdl_catalog', true ) ) {
        wp_die( 'Unknown brand kit.', '', array( 'response' => 400 ) );
    }
    $saved = wp_update_post( array( 'ID' => $id, 'post_status' => $state ), true );
    if ( is_wp_error( $saved ) ) {
        wp_die( esc_html( $saved->get_error_message() ) );
    }
    wp_safe_redirect( admin_url( 'upload.php?page=brandkit-downloads' ) );
    exit;
} );

function admin_page() {
    $kits = get_posts( array( 'post_type' => 'bkdl_kit', 'post_status' => array( 'private', 'draft' ), 'numberposts' => -1, 'orderby' => 'ID', 'order' => 'DESC' ) );
    $imported = absint( $_GET['imported'] ?? 0 );
    $upload_limit = min( wp_max_upload_size(), 34 * MB_IN_BYTES );
    ?>
    <div class="wrap bkdl-admin">
        <h1>Brand kits</h1>
        <?php if ( $imported && 'bkdl_kit' === get_post_type( $imported ) && 'private' === get_post_status( $imported ) ) : ?>
            <div class="notice notice-success"><p><?php echo esc_html( get_post_field( 'post_title', $imported ) ); ?> imported. Add a <strong>Brand kit download</strong> block to a page to share a file.</p></div>
        <?php endif; ?>
        <section class="bkdl-panel">
            <h2>Import a kit</h2>
            <p>Choose a Brandkit ZIP or a source ZIP containing brand.json. Select the files you want to make available to editors.</p>
            <form id="brandkit-import" data-ajax="<?php echo esc_url( admin_url( 'admin-ajax.php' ) ); ?>"
                data-assets="<?php echo esc_url( plugins_url( 'assets/', __FILE__ ) ); ?>"
                data-version="<?php echo esc_attr( VERSION ); ?>" data-prepare-nonce="<?php echo esc_attr( wp_create_nonce( 'bkdl_prepare' ) ); ?>"
                data-file-url="<?php echo esc_url( add_query_arg( array( 'action' => 'bkdl_editor_file', '_ajax_nonce' => wp_create_nonce( 'bkdl_editor_file' ) ), admin_url( 'admin-ajax.php' ) ) ); ?>"
                data-nonce="<?php echo esc_attr( wp_create_nonce( 'bkdl_import' ) ); ?>" data-upload-limit="<?php echo esc_attr( $upload_limit ); ?>">
                <fieldset name="controls">
                    <label>Brand kit ZIP <input type="file" name="archive" accept=".zip,application/zip" required></label>
                    <label hidden>Brand definition <select name="definition"></select></label>
                    <div id="brandkit-review" hidden>
                        <label>Find downloads <input type="search" name="search" placeholder="Name, file type or group"></label>
                        <div id="brandkit-choices"></div>
                        <p class="description">Up to 100 files per import, 8 MB per file. This site's upload limit is <?php echo esc_html( size_format( $upload_limit ) ); ?>.</p>
                        <button class="button button-primary" type="submit" disabled>Import downloads</button>
                    </div>
                </fieldset>
            </form>
            <p role="status" id="brandkit-status" aria-live="polite"></p>
        </section>
        <section class="bkdl-panel">
            <h2>Imported kits</h2>
            <?php if ( ! $kits ) : ?><p>Your imported kits will appear here.</p><?php endif; ?>
            <?php foreach ( $kits as $kit ) :
                $catalog = get_post_meta( $kit->ID, '_bkdl_catalog', true );
                if ( ! is_array( $catalog ) ) { continue; }
                $active = 'private' === $kit->post_status;
                $todo = array();
                $eligible = 0;
                foreach ( $catalog['assets'] as $asset ) {
                    $kind = file_controls( $asset )['kind'];
                    if ( ! $active || ! $kind ) { continue; }
                    ++$eligible;
                    if ( ! preview_pages( $asset['id'] ) ) {
                        $todo[] = array( 'id' => $asset['id'], 'title' => $asset['title'], 'filename' => $asset['filename'], 'kind' => $kind );
                    }
                }
                ?>
                <div class="bkdl-kit">
                    <div><details>
                        <summary><strong><?php echo esc_html( $kit->post_title ); ?></strong>
                            <?php echo esc_html( implode( ' · ', array_filter( array(
                                $catalog['version'], count( $catalog['assets'] ) . ' downloads', get_the_date( '', $kit ), $active ? '' : 'Archived',
                            ) ) ) ); ?>
                        </summary>
                        <ul><?php foreach ( $catalog['assets'] as $item ) : ?>
                            <li><?php echo esc_html( $item['title'] . ' — ' . $item['filename'] ); ?></li>
                        <?php endforeach; ?></ul>
                    </details>
                    <?php if ( $eligible ) : ?>
                        <div class="bkdl-preparation" data-todo="<?php echo esc_attr( wp_json_encode( $todo ) ); ?>"
                            data-auto="<?php echo (int) ( $kit->ID === $imported ); ?>" data-total="<?php echo esc_attr( $eligible ); ?>">
                            <span role="status"><?php echo esc_html( ( $eligible - count( $todo ) ) . ' of ' . $eligible . ' previews ready.' ); ?></span>
                            <?php if ( $todo ) : ?><button type="button" class="button">Generate missing previews</button><?php endif; ?>
                        </div>
                    <?php endif; ?></div>
                    <form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
                        <?php wp_nonce_field( 'bkdl_visibility_' . $kit->ID ); ?>
                        <input type="hidden" name="action" value="bkdl_visibility">
                        <input type="hidden" name="kit" value="<?php echo esc_attr( $kit->ID ); ?>">
                        <input type="hidden" name="state" value="<?php echo $active ? 'draft' : 'private'; ?>">
                        <button class="button-link" type="submit"><?php echo $active ? 'Archive' : 'Restore'; ?></button>
                    </form>
                </div>
            <?php endforeach; ?>
        </section>
    </div>
    <script type="module" src="<?php echo esc_url( plugins_url( 'assets/import.js', __FILE__ ) . '?ver=' . VERSION ); ?>"></script>
    <?php
}
