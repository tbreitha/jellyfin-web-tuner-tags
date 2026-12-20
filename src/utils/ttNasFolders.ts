import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

/**
 * Tuner-Tags: Musik so zeigen, wie sie auf der Platte liegt (Ordner → Unterordner → Lieder).
 * Jellyfin führt Ordner in Musikbibliotheken als Künstler bzw. Album – ein Klick würde dann die Künstler-/Albumseite
 * öffnen. Als „Folder“ ausgegeben führt der Klick in die Ordnerliste (#/list?parentId=…), Cover bleiben erhalten.
 */
const FOLDER_LIKE = ['MusicArtist', 'MusicAlbum'];

export const NAS_FOLDER_PARENT_TYPES = ['Folder', 'MusicArtist', 'MusicAlbum'];

export function toNasFolders<T extends BaseItemDto>(items: T[] | null | undefined): T[] {
    return (items ?? [])
        .map(item => (item.IsFolder && item.Type && FOLDER_LIKE.includes(item.Type) ? { ...item, Type: 'Folder' } as T : item))
        // Ordner vor Dateien, Reihenfolge des Servers innerhalb der Gruppen beibehalten
        .map((item, index) => ({ item, index }))
        .sort((a, b) => Number(!!b.item.IsFolder) - Number(!!a.item.IsFolder) || a.index - b.index)
        .map(x => x.item);
}
