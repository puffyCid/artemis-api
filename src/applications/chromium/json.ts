import { BookmarkType, BrowserType, ChromiumBookmarks, ChromiumProfiles, Extension, } from "../../../types/applications/chromium";
import { FileError } from "../../filesystem/errors";
import { readTextFile } from "../../filesystem/files";
import { isFileEntry } from "../../filesystem/tree";
import { webkitToIso } from "../../time/conversion";

/**
 * Get installed Chromium extensions
 * @param profiles Array of `ChromiumProfiles`
 * @returns Array of parsed extensions
 */
export function chromiumExtensions(profiles: ChromiumProfiles[]): Extension[] {
    const hits: Extension[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("*/Extensions/*/*/manifest.json");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const extension = readTextFile(entry.handle);
            if (extension instanceof FileError) {
                console.warn(`Failed to read file '${entry.meta.display_path}': ${extension}`);
                continue;
            }

            try {
                const data = JSON.parse(extension);
                const ext_info: Extension = {
                    version: profile.version,
                    message: `Extension: ${data[ "name" ] ?? ""} | Version: ${data[ "version" ] ?? ""}`,
                    datetime: entry.times.created,
                    browser: profile.browser,
                    timestamp_desc: "Extension Created",
                    artifact: "Browser Extension",
                    data_type: `applications:${profile.browser.toLowerCase()}:extensions:entry`,
                    name: data[ "name" ] ?? "",
                    author: "",
                    description: data[ "description" ] ?? "",
                    evidence: entry.meta.display_path,
                    extension_version: data[ "version" ] ?? "",
                };

                if (data[ "author" ] === undefined) {
                    hits.push(ext_info);
                    continue;
                }

                if (data[ "author" ][ "email" ] !== undefined) {
                    ext_info.author = data[ "author" ][ "email" ] ?? "";
                }

                hits.push(ext_info);
            } catch (err) {
                console.warn(`Failed to parse '${entry.meta.display_path}': ${err}`);
            }
        }
    }

    return hits;
}


/**
 * Get Chromium Bookmarks
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @returns Array of `ChromiumBookmarks`
 */
export function chromiumBookmarks(profiles: ChromiumProfiles[]): ChromiumBookmarks[] {
    let hits: ChromiumBookmarks[] = [];

    for (const profile of profiles) {
        const matches = profile.tree.glob("*/Bookmarks");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const bookmark = readTextFile(entry.handle);
            if (bookmark instanceof FileError) {
                console.warn(`Failed to read file '${entry.meta.display_path}': ${bookmark}`);
                continue;
            }

            try {
                const book_json = JSON.parse(bookmark);
                const bar = book_json[ "roots" ]?.[ "bookmark_bar" ]?.[ "children" ] as
                    | Record<string, string | Record<string, string>[] | undefined>[]
                    | undefined;
                hits = hits.concat(getBookmarkChildren(bar, entry.meta.display_path, profile.version, BookmarkType.Bar, profile.browser));

                const other = book_json[ "roots" ]?.[ "other" ]?.[ "children" ] as
                    | Record<string, string | Record<string, string>[] | undefined>[]
                    | undefined;
                hits = hits.concat(getBookmarkChildren(other, entry.meta.display_path, profile.version, BookmarkType.Other, profile.browser));

                const synced = book_json[ "roots" ]?.[ "synced" ]?.[ "children" ] as
                    | Record<string, string | Record<string, string>[] | undefined>[]
                    | undefined;
                hits = hits.concat(getBookmarkChildren(synced, entry.meta.display_path, profile.version, BookmarkType.Sync, profile.browser));
            } catch (err) {
                console.warn(`Failed to parse '${entry.meta.display_path}': ${err}`);
            }
        }
    }

    return hits;
}

/**
 * Function to try to get children bookmark info
 * @param book Parsed Bookmark children
 * @returns Extract array of `ChromiumBookmarkChildren`
 */
function getBookmarkChildren(
    book:
        | Record<string, string | Record<string, string>[] | undefined>[]
        | undefined,
    path: string,
    version: string,
    bookmark_type: BookmarkType,
    browser: BrowserType
): ChromiumBookmarks[] {
    let books: ChromiumBookmarks[] = [];
    if (typeof book === "undefined") {
        return books;
    }
    for (const entry of book) {
        if (typeof entry[ "children" ] === "undefined") {
            const book_entry: ChromiumBookmarks = {
                date_added: webkitToIso(BigInt(entry[ "date_added" ] as string)),
                date_last_used: webkitToIso(BigInt(entry[ "date_last_used" ] as string)),
                guid: entry[ "guid" ] as string,
                id: Number(entry[ "id" ] as string),
                name: entry[ "name" ] as string,
                type: entry[ "type" ] as string,
                url: entry[ "url" ] as string,
                bookmark_type,
                evidence: path,
                version,
                message: `Bookmark - ${entry[ "name" ] as string}`,
                datetime: webkitToIso(BigInt(entry[ "date_added" ] as string)),
                timestamp_desc: "Bookmark Added",
                artifact: "Browser Bookmark",
                data_type: `applications:${browser.toLowerCase()}:bookmark:entry`,
                browser,
            };
            books.push(book_entry);
            continue;
        }

        books = books.concat(
            getBookmarkChildren(
                entry[ "children" ] as
                | Record<string, string | Record<string, string>[] | undefined>[]
                | undefined,
                path,
                version,
                bookmark_type,
                browser
            ),
        );
    }

    return books;
}
