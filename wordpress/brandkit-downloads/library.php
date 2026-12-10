<?php
namespace Brandkit\Downloads;

defined( 'ABSPATH' ) || exit;

function file_controls( $item ) {
    $ext = strtolower( pathinfo( $item['filename'], PATHINFO_EXTENSION ) );
    $kind = '';
    $copy = '';
    if ( in_array( $ext, array( 'svg', 'png', 'jpg', 'jpeg', 'webp', 'avif', 'gif', 'ico' ), true ) ) {
        $kind = 'image';
        $copy = 'Copy image';
    } elseif ( 'html' === $ext && ( $item['signature'] ?? preg_match( '/signature/i', $item['filename'] . ' ' . $item['title'] ) ) ) {
        $kind = 'signature';
        $copy = 'Copy signature';
    } elseif ( in_array( $ext, array( 'css', 'html', 'json', 'txt', 'md', 'csv' ), true ) ) {
        $kind = 'text';
        $copy = 'Copy text';
    } elseif ( in_array( $ext, array( 'docx', 'dotx', 'pptx', 'potx', 'pdf', 'xlsx' ), true ) ) {
        $kind = 'document';
    }
    return array( 'kind' => $kind, 'copyLabel' => $copy );
}

function list_kits() {
    $posts = get_posts( array( 'post_type' => 'bkdl_kit', 'post_status' => 'private', 'numberposts' => -1, 'orderby' => 'ID', 'order' => 'DESC' ) );
    $kits = array();
    foreach ( $posts as $post ) {
        $catalog = get_post_meta( $post->ID, '_bkdl_catalog', true );
        if ( is_array( $catalog ) ) {
            $kits[] = array(
                'id' => $post->ID, 'name' => $post->post_title, 'version' => $catalog['version'],
                'date' => get_the_date( '', $post ), 'assets' => array_values( array_map(
                    static fn( $file ) => $file + file_controls( $file ) + array( 'pages' => count( preview_pages( $file['id'] ) ) ), $catalog['assets']
                ) ),
            );
        }
    }
    return $kits;
}

function asset_info( $id ) {
    $asset = $id ? get_post( $id ) : null;
    if ( ! $asset || 'bkdl_file' !== $asset->post_type || 'private' !== $asset->post_status || ! $asset->post_parent ) {
        return null;
    }
    $kit = get_post( $asset->post_parent );
    if ( ! $kit || 'bkdl_kit' !== $kit->post_type || 'private' !== $kit->post_status ) {
        return null;
    }
    $catalog = get_post_meta( $kit->ID, '_bkdl_catalog', true );
    return $catalog['assets'][ $id ] ?? null;
}

add_action( 'before_delete_post', function ( $id, $post ) {
    $child_type = array( 'bkdl_kit' => 'bkdl_file', 'bkdl_file' => 'bkdl_preview' )[ $post->post_type ] ?? '';
    if ( ! $child_type ) {
        return;
    }
    $children = get_posts( array( 'post_type' => $child_type, 'post_status' => 'private', 'post_parent' => $id, 'numberposts' => -1, 'fields' => 'ids' ) );
    foreach ( $children as $child ) {
        wp_delete_post( $child, true );
    }
}, 10, 2 );

function insert_library_post( $type, $title, $parent = 0 ) {
    $id = wp_insert_post( wp_slash( array(
        'post_type' => $type, 'post_title' => $title, 'post_status' => $parent ? 'private' : 'draft', 'post_parent' => $parent,
    ) ), true );
    if ( is_wp_error( $id ) || ! $id ) {
        throw new \RuntimeException( 'WordPress could not create a library record.' );
    }
    return $id;
}

function manifest_text( $value, $limit ) {
    if ( ! is_string( $value ) || strlen( $value ) > $limit ) {
        throw new \RuntimeException( 'A library label is invalid.' );
    }
    return sanitize_text_field( $value );
}

/** Read only numbered members from the prepared selection. No archive entry is extracted to the web root. */
function import_selection( $path ) {
    if ( ! class_exists( '\ZipArchive' ) ) {
        throw new \RuntimeException( 'Enable the PHP ZIP extension to import downloads.' );
    }
    $zip = new \ZipArchive();
    if ( filesize( $path ) > 34 * MB_IN_BYTES || true !== $zip->open( $path, \ZipArchive::RDONLY ) ) {
        throw new \RuntimeException( 'WordPress could not open the download bundle.' );
    }
    $kit_id = 0;
    try {
        $metadata = $zip->statName( 'downloads.json' );
        if ( ! $metadata || $metadata['size'] > 256 * KB_IN_BYTES || $zip->numFiles > 101 ) {
            throw new \RuntimeException( 'The download manifest is missing or too large.' );
        }
        $data = json_decode( (string) $zip->getFromIndex( $metadata['index'], 256 * KB_IN_BYTES ), true );
        $rows = $data['assets'] ?? null;
        if ( 'brandkit-downloads/1' !== ( $data['format'] ?? null ) || ! is_array( $rows )
            || ! array_is_list( $rows ) || ! count( $rows ) || count( $rows ) + 1 !== $zip->numFiles ) {
            throw new \RuntimeException( 'Choose a brand kit with a valid download selection.' );
        }
        $name = manifest_text( $data['name'] ?? null, 400 );
        $version = manifest_text( $data['version'] ?? '', 100 );
        if ( '' === $name ) {
            throw new \RuntimeException( 'The kit needs a name.' );
        }
        $formats = json_decode( file_get_contents( __DIR__ . '/formats.json' ), true );
        $assets = array();
        $total = 0;
        $kit_id = insert_library_post( 'bkdl_kit', $name );
        foreach ( $rows as $i => $row ) {
            $stat = $zip->statName( 'files/' . $i );
            $size = $row['bytes'] ?? null;
            $filename = sanitize_file_name( manifest_text( $row['filename'] ?? null, 250 ) );
            $title = manifest_text( $row['title'] ?? null, 1024 );
            $group = manifest_text( $row['group'] ?? '', 100 );
            $digest = $row['sha256'] ?? null;
            if ( ! $stat || ! is_int( $size ) || $size < 1 || $size > 8 * MB_IN_BYTES || $stat['size'] !== $size
                || ( $total += $size ) > 32 * MB_IN_BYTES || ! is_string( $digest ) || ! preg_match( '/^[a-f0-9]{64}$/D', $digest )
                || ! $title || ! in_array( strtolower( pathinfo( $filename, PATHINFO_EXTENSION ) ), $formats, true ) ) {
                throw new \RuntimeException( 'One of the selected files has an invalid name, type or size.' );
            }
            $bytes = $zip->getFromIndex( $stat['index'], $size );
            if ( false === $bytes || strlen( $bytes ) !== $size || ! hash_equals( $digest, hash( 'sha256', $bytes ) ) ) {
                throw new \RuntimeException( 'A file failed its integrity check. Import the kit again.' );
            }
            $id = insert_library_post( 'bkdl_file', $title, $kit_id );
            // Bound each database write and load binary metadata only for the file being downloaded.
            for ( $offset = 0; $offset < $size; $offset += 384 * KB_IN_BYTES ) {
                $part = base64_encode( substr( $bytes, $offset, 384 * KB_IN_BYTES ) );
                if ( ! add_post_meta( $id, '_bkdl_bytes', $part ) ) {
                    throw new \RuntimeException( 'WordPress could not save a file.' );
                }
            }
            $assets[ $id ] = array( 'id' => $id, 'title' => $title, 'filename' => $filename, 'group' => $group, 'bytes' => $size );
            if ( 'html' === strtolower( pathinfo( $filename, PATHINFO_EXTENSION ) ) && stripos( substr( $bytes, 0, 2048 ), ' email signature</title>' ) !== false ) {
                $assets[ $id ]['signature'] = true;
            }
        }
        $catalog = array( 'version' => $version, 'assets' => $assets );
        if ( ! add_post_meta( $kit_id, '_bkdl_catalog', wp_slash( $catalog ), true ) ) {
            throw new \RuntimeException( 'WordPress could not save the kit index.' );
        }
        $saved = wp_update_post( array( 'ID' => $kit_id, 'post_status' => 'private' ), true );
        if ( ! $saved || is_wp_error( $saved ) ) {
            throw new \RuntimeException( 'WordPress could not finish the import.' );
        }
        return $kit_id;
    } catch ( \Throwable $error ) {
        if ( $kit_id ) {
            wp_delete_post( $kit_id, true );
        }
        throw $error;
    } finally {
        $zip->close();
    }
}
