<?php
namespace Brandkit\Downloads;

defined( 'ABSPATH' ) || exit;

// A file's content holds only the IDs of its finished preview pages. Each page can be read independently.
function preview_pages( $id ) {
    $post = get_post( $id );
    if ( ! $post || 'bkdl_file' !== $post->post_type || '' === $post->post_content ) {
        return array();
    }
    $pages = json_decode( $post->post_content, true );
    return is_array( $pages ) && array_is_list( $pages ) ? $pages : array();
}

function store_previews( $id, $path ) {
    global $wpdb;
    $item = asset_info( $id );
    $kind = $item ? file_controls( $item )['kind'] : '';
    if ( ! $kind ) {
        throw new \RuntimeException( 'This file is unavailable for preview.' );
    }
    $existing = preview_pages( $id );
    if ( $existing ) {
        return count( $existing );
    }
    $binary = in_array( $kind, array( 'document', 'image' ), true );
    $zip = new \ZipArchive();
    if ( filesize( $path ) > 16 * MB_IN_BYTES || true !== $zip->open( $path, \ZipArchive::RDONLY ) ) {
        throw new \RuntimeException( 'WordPress could not open the preview bundle.' );
    }
    $created = array();
    try {
        $count = $zip->numFiles;
        if ( $count < 1 || $count > 64 || ( 'document' !== $kind && 1 !== $count ) ) {
            throw new \RuntimeException( 'The preview has an invalid number of pages.' );
        }
        $total = 0;
        for ( $i = 1; $i <= $count; $i++ ) {
            $stat = $zip->statName( (string) $i );
            if ( ! $stat || $stat['size'] < 1 || $stat['size'] > 4 * MB_IN_BYTES || ( $total += $stat['size'] ) > 16 * MB_IN_BYTES ) {
                throw new \RuntimeException( 'A preview page is missing or too large.' );
            }
            $bytes = $zip->getFromIndex( $stat['index'], $stat['size'] );
            if ( false === $bytes || strlen( $bytes ) !== $stat['size'] ) {
                throw new \RuntimeException( 'A preview page could not be read.' );
            }
            if ( $binary ) {
                $image = @getimagesizefromstring( $bytes );
                if ( ! $image || IMAGETYPE_PNG !== $image[2] || max( $image[0], $image[1] ) > 1600 ) {
                    throw new \RuntimeException( 'A preview page is not a supported PNG.' );
                }
            } elseif ( str_contains( $bytes, "\0" ) || ! preg_match( '//u', $bytes ) ) {
                throw new \RuntimeException( 'The preview text is invalid.' );
            }
            $page = wp_insert_post( array(
                'post_type' => 'bkdl_preview', 'post_status' => 'private', 'post_parent' => $id,
                'post_title' => (string) $i, 'post_content' => base64_encode( $bytes ),
            ), true );
            if ( ! $page || is_wp_error( $page ) ) {
                throw new \RuntimeException( 'WordPress could not save a preview page.' );
            }
            $created[] = $page;
        }
        // Publish a complete set once. A retry or a second administrator can safely finish the same file.
        $saved = $wpdb->update( $wpdb->posts, array( 'post_content' => wp_json_encode( $created ) ),
            array( 'ID' => $id, 'post_type' => 'bkdl_file', 'post_status' => 'private', 'post_content' => '' ) );
        clean_post_cache( $id );
        if ( 1 === $saved ) {
            $created = array();
            return $count;
        }
        $existing = preview_pages( $id );
        if ( $existing ) {
            return count( $existing );
        }
        throw new \RuntimeException( 'WordPress could not finish saving the preview.' );
    } finally {
        $zip->close();
        foreach ( $created as $page ) {
            wp_delete_post( $page, true );
        }
    }
}

function send_preview( $id, $number ) {
    $item = asset_info( $id );
    $pages = $item ? preview_pages( $id ) : array();
    $number = filter_var( $number, FILTER_VALIDATE_INT, array( 'options' => array( 'min_range' => 1 ) ) );
    $page_id = $number ? ( $pages[ $number - 1 ] ?? 0 ) : 0;
    $page = $page_id ? get_post( $page_id ) : null;
    if ( ! $page || 'bkdl_preview' !== $page->post_type || 'private' !== $page->post_status || $id !== (int) $page->post_parent ) {
        unavailable();
    }
    $kind = file_controls( $item )['kind'];
    $image = in_array( $kind, array( 'document', 'image' ), true );
    $etag = '"bkdl-preview-' . $page_id . '"';
    header( 'Cache-Control: private, no-cache, must-revalidate' );
    header( 'ETag: ' . $etag );
    header( 'Vary: Cookie', false );
    header( 'X-Content-Type-Options: nosniff' );
    header( "Content-Security-Policy: sandbox; default-src 'none'" );
    $validators = array_map( 'trim', explode( ',', wp_unslash( $_SERVER['HTTP_IF_NONE_MATCH'] ?? '' ) ) );
    if ( in_array( $etag, $validators, true ) || in_array( 'W/' . $etag, $validators, true ) || in_array( '*', $validators, true ) ) {
        status_header( 304 );
        exit;
    }
    $bytes = base64_decode( $page->post_content, true );
    if ( false === $bytes ) {
        unavailable();
    }
    header( $image ? 'Content-Type: image/png' : 'Content-Type: text/plain; charset=UTF-8' );
    header( 'Content-Length: ' . strlen( $bytes ) );
    if ( 'HEAD' !== ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) ) {
        echo $bytes;
    }
    exit;
}
