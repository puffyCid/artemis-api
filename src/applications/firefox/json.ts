import { FirefoxBookmark, FirefoxBookmarkRaw, FirefoxProfiles, FirefoxAddons, FirefoxSession, FirefoxSessionRaw } from "../../../types/applications/firefox";
import { readTextFile } from "../../filesystem/files";
import { FileError } from "../../filesystem/errors";
import { Endian, nomUnsignedEightBytes, nomUnsignedFourBytes } from "../../nom/helpers";
import { NomError } from "../../nom/error";
import { decompress_lz4 } from "../../compression/decompress";
import { CompressionError } from "../../compression/errors";
import { extractUtf8String } from "../../encoding/strings";
import { unixEpochToISO } from "../../time/conversion";
import { isFileEntry } from "../../filesystem/tree";
import { Accessor } from "../../filesystem/accessor";
import { SourceHandle } from "../../../types/filesystem/accessor";

/**
 * Get Firefox bookmarks
 * @param paths Array of `FirefoxProfiles`
 * @param platform Platform to parse Firefox bookmarks
 * @returns Array of `FirefoxBookmark`
 */
export function firefoxBookmark(profiles: FirefoxProfiles[], accessor: Accessor, source: SourceHandle): FirefoxBookmark[] {
    const bookmark: FirefoxBookmark[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("bookmarkbackups/bookmarks*");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const bytes = accessor.sourceReadFileHandle(source, entry.handle);
            if (bytes instanceof FileError) {
                continue;
            }

            const decom_bytes = parseCompression(bytes);
            if (decom_bytes instanceof NomError || decom_bytes instanceof CompressionError) {
                continue;
            }
            const text = extractUtf8String(decom_bytes);
            extractBookmark(text, profile.version, entry.meta.display_path, bookmark);
        }
    }

    return bookmark;
}

/**
 * Function to decompress lz4 compressed data
 * @param bytes Bytes associated with compressed data
 * @returns Decompressed bytes or `NomError` or `CompressionError`
 */
function parseCompression(bytes: Uint8Array): Uint8Array | NomError | CompressionError {
    const remaining = nomUnsignedEightBytes(bytes, Endian.Le);
    if (remaining instanceof NomError) {
        return remaining;
    }

    const decom_size = nomUnsignedFourBytes(remaining.remaining, Endian.Le);
    if (decom_size instanceof NomError) {
        return decom_size;
    }

    const decom_bytes = decompress_lz4(decom_size.remaining, decom_size.value, new Uint8Array());
    if (decom_bytes instanceof CompressionError) {
        return decom_bytes;
    }

    return decom_bytes;
}

/**
 * Function to extract bookmark info
 * @param data Bookmark JSON text
 * @param version Firefox version
 * @param path Path to Firefox profile
 * @param evidence Path to bookmark file
 * @returns Array of `FirefoxBookmark`
 */
function extractBookmark(data: string, version: string, evidence: string, bookmark: FirefoxBookmark[]): void {
    const book = JSON.parse(data) as FirefoxBookmarkRaw;
    if (Array.isArray(book.children)) {
        extractChildren(book.children, version, evidence, bookmark);
    }
}

/**
 * Function to extract bookmark children info
 * @param data Bookmark JSON text
 * @param version Firefox version
 * @param path Path to Firefox profile
 * @param evidence Path to bookmark file
 * @returns Array of `FirefoxBookmark`
 */
function extractChildren(data: FirefoxBookmarkRaw[], version: string, evidence: string, bookmark: FirefoxBookmark[]): void {
    for (const child of data) {
        if (child.typeCode === 1) {
            const value: FirefoxBookmark = {
                timestamp_desc: "Bookmark Created",
                artifact: "Browser Bookmark",
                data_type: "application:firefox:bookmark:entry",
                datetime: unixEpochToISO(child.dateAdded ?? 0),
                message: `Bookmark for '${child.uri ?? "Unknown"}'`,
                version,
                evidence,
                added: unixEpochToISO(child.dateAdded ?? 0),
                last_modified: unixEpochToISO(child.lastModified ?? 0),
                title: child.title,
                id: child.id,
                guid: child.guid,
                icon: child.iconUri ?? "Unknown",
                uri: child.uri ?? "Unknown"
            };
            bookmark.push(value);
        }

        if (Array.isArray(child.children)) {
            extractChildren(child.children, version, evidence, bookmark);
        }
    }
}


/**
 * Get installed Firefox addons
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxAddons`
 */
export function firefoxAddons(profiles: FirefoxProfiles[]): FirefoxAddons[] {
    const extensions: FirefoxAddons[] = [];
    for (const profile of profiles) {
        const file = profile.tree.file("extensions.json");
        if (file instanceof FileError) {
            continue;
        }

        const text = readTextFile(file.handle);
        if (text instanceof FileError) {
            console.warn(`Failed to read FireFox extensions '${file.meta.display_path}': ${text}`);
            continue;
        }

        try {
            const data = JSON.parse(text)[ "addons" ];
            for (const entry of data) {
                const value: FirefoxAddons = {
                    installed: unixEpochToISO(entry[ "installDate" ] ?? 0),
                    updated: unixEpochToISO(entry[ "updateDate" ] ?? 0),
                    active: entry[ "active" ] ?? false,
                    visible: entry[ "visible" ] ?? false,
                    author: entry[ "id" ] ?? "",
                    addon_version: entry[ "version" ] ?? "",
                    path: entry[ "path" ] ?? "",
                    evidence: file.meta.display_path,
                    message: `Addon ${entry[ "defaultLocale" ][ "name" ] ?? ""} installed`,
                    datetime: unixEpochToISO(entry[ "installDate" ] ?? 0),
                    name: entry[ "defaultLocale" ][ "name" ] ?? "",
                    description: entry[ "defaultLocale" ][ "description" ] ?? "",
                    creator: entry[ "defaultLocale" ][ "creator" ] ?? "",
                    timestamp_desc: "Extension Installed",
                    artifact: "Browser Extension",
                    data_type: "application:firefox:extension:entry",
                    version: profile.version,
                };
                extensions.push(value);
            }
        } catch (err) {
            console.warn(`Failed to parse FireFox extensions '${file.meta.display_path}': ${err}`);
        }
    }

    return extensions;
}

/**
 * Get Firefox sessions
 * @param profiles Array of `FirefoxProfiles`
 * @param platform Platform to parse Firefox sessions
 * @returns Array of `FirefoxSession`
 */
export function firefoxSessions(profiles: FirefoxProfiles[], accessor: Accessor, source: SourceHandle): FirefoxSession[] {
    const values: FirefoxSession[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("sessionstore-backups/*");
        if (matches instanceof FileError) {
            continue;
        }
        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const bytes = accessor.sourceReadFileHandle(source, entry.handle);
            if (bytes instanceof FileError) {
                continue;
            }

            const decom_bytes = parseCompression(bytes);
            if (decom_bytes instanceof NomError || decom_bytes instanceof CompressionError) {
                continue;
            }
            const text = extractUtf8String(decom_bytes);
            extractSession(text, profile.version, entry.meta.display_path, values);
        }
    }

    return values;
}

/**
 * Extract some of the data from the complex JSON object
 * @param data Complex JSON string
 * @param version Firefox version
 * @param path Path to Firefox profile
 * @param evidence Path to bookmark file
 * @returns Array of `FirefoxSession`
 */
function extractSession(data: string, version: string, evidence: string, values: FirefoxSession[]): void {
    try {
        const sess: FirefoxSessionRaw = JSON.parse(data);
        const started = sess.session.startTime;
        for (const win of sess.windows) {
            for (const tab of win.tabs) {
                for (const entry of tab.entries) {
                    const value: FirefoxSession = {
                        timestamp_desc: "Session Started",
                        artifact: "Browser Session",
                        data_type: "application:firefox:session:entry",
                        datetime: unixEpochToISO(started),
                        message: `Session URL '${entry.url}'`,
                        version,
                        evidence,
                        last_accessed: unixEpochToISO(tab.lastAccessed),
                        url: entry.url,
                        title: entry.title,
                        id: entry.ID,
                        tab_closed: "1970-01-01T00:00:00.000Z",
                        window_closed: unixEpochToISO(win.closedAt ?? 0),
                        session_start: unixEpochToISO(started)
                    };
                    values.push(value);
                }
            }

            for (const tab of win._closedTabs) {
                for (const entry of tab.state.entries) {
                    const value: FirefoxSession = {
                        timestamp_desc: "Session Started",
                        artifact: "Browser Session",
                        data_type: "application:firefox:session:entry",
                        datetime: unixEpochToISO(started),
                        message: `Session URL '${entry.url}'`,
                        version,
                        evidence,
                        last_accessed: unixEpochToISO(tab.state.lastAccessed),
                        url: entry.url,
                        title: entry.title,
                        id: entry.ID,
                        tab_closed: unixEpochToISO(tab.closedAt),
                        window_closed: unixEpochToISO(win.closedAt ?? 0),
                        session_start: unixEpochToISO(started)
                    };
                    values.push(value);
                }
            }
        }
    } catch (err) {
        console.warn(`Failed to parse FireFox sessions '${evidence}': ${err}`);
    }
}

/**
 * Function to test the Firefox JSON file parsing  
 * This function should not be called unless you are developing the artemis-api  
 * Or want to validate the Firefox JSON parsing
 */
export function testFirefoxJsonFiles(): void {
    /*
    const path: FirefoxProfiles = {
        full_path: "../../test_data/firefox/v148.0.2",
        version: "148.0.2",
    };

    const ext = firefoxAddons([ path ], PlatformType.Darwin);
    if (ext.length !== 13) {
        throw `Got length ${ext.length} expected 13.......firefoxAddons ❌`;
    }

    if (ext[ 0 ]?.name != "Data Leak Blocker") {
        throw `Got name ${ext[ 0 ]?.name} expected "Data Leak Blocker".......firefoxAddons ❌`;
    }
    console.info(`  Function firefoxAddons ✅`);

    const book = firefoxBookmark([ path ], PlatformType.Darwin);
    if (book.length !== 7) {
        throw `Got length ${book.length} expected 7.......firefoxBookmark ❌`;
    }

    if (book[ 0 ]?.uri != "https://support.mozilla.org/products/firefox") {
        throw `Got name ${book[ 0 ]?.uri} expected "https://support.mozilla.org/products/firefox".......firefoxBookmark ❌`;
    }
    console.info(`  Function firefoxBookmark ✅`);

    const sess = firefoxSessions([ path ], PlatformType.Darwin);
    if (sess.length !== 133) {
        throw `Got length ${sess.length} expected 133.......firefoxSessions ❌`;
    }

    if (sess[ 0 ]?.url != "about:home") {
        throw `Got name ${sess[ 0 ]?.url} expected "about:home".......firefoxSessions ❌`;
    }
    console.info(`  Function firefoxSessions ✅`);
    */
}