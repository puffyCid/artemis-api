import { FirefoxCookies, FirefoxDownloads, FirefoxFavicons, FirefoxFormHistory, FirefoxHistory, FirefoxPermissions, FirefoxProfiles, FirefoxStorage, PermissionExpire, PermissionType, Respository } from "../../../types/applications/firefox";
import { AccessorProtocol, FileEntry } from "../../../types/filesystem/accessor";
import { FileError } from "../../filesystem/errors";
import { unixEpochToISO } from "../../time/conversion";
import { Unfold } from "../../unfold/client";
import { UnfoldError } from "../../unfold/error";
import { ApplicationError } from "../errors";
import { querySqlite, Sqlite } from "../sqlite";

const TABLE_SCHEMA = new Map<string, Set<string>>();

const HISTORY: [ string, "moz_places" | "moz_origins", string[] ][] = [
    [ "moz_places_id", "moz_places", [ "id" ] ],
    [ "url", "moz_places", [ "url" ] ],
    [ "title", "moz_places", [ "title" ] ],
    [ "rev_host", "moz_places", [ "rev_host" ] ],
    [ "visit_count", "moz_places", [ "visit_count" ] ],
    [ "hidden", "moz_places", [ "hidden" ] ],
    [ "typed", "moz_places", [ "typed" ] ],
    [ "last_visit_date", "moz_places", [ "last_visit_date" ] ],
    [ "guid", "moz_places", [ "guid" ] ],
    [ "foreign_count", "moz_places", [ "foreign_count" ] ],
    [ "url_hash", "moz_places", [ "url_hash" ] ],
    [ "description", "moz_places", [ "description" ] ],
    [ "preview_image_url", "moz_places", [ "preview_image_url" ] ],
    [ "frequency", "moz_places", [ "frecency" ] ],
    [ "prefix", "moz_origins", [ "prefix" ] ],
    [ "host", "moz_origins", [ "host" ] ],
    [ "origin_frequency", "moz_origins", [ "frecency" ] ],
];

const REQUIRED_HISTORY = new Set([ "moz_places_id", "url" ]);

const DOWNLOAD_PLACES: [ string, "moz_places", string[] ][] = [
    [ "moz_places_id", "moz_places", [ "id" ] ],
    [ "url", "moz_places", [ "url" ] ],
    [ "title", "moz_places", [ "title" ] ],
    [ "rev_host", "moz_places", [ "rev_host" ] ],
    [ "visit_count", "moz_places", [ "visit_count" ] ],
    [ "hidden", "moz_places", [ "hidden" ] ],
    [ "typed", "moz_places", [ "typed" ] ],
    [ "frequency", "moz_places", [ "frecency" ] ],
    [ "last_visit_date", "moz_places", [ "last_visit_date" ] ],
    [ "guid", "moz_places", [ "guid" ] ],
    [ "foreign_count", "moz_places", [ "foreign_count" ] ],
    [ "url_hash", "moz_places", [ "url_hash" ] ],
    [ "description", "moz_places", [ "description" ] ],
    [ "preview_image_url", "moz_places", [ "preview_image_url" ] ],
];

const REQUIRED_DOWNLOADS = new Set([ "moz_places_id", "url" ]);

const COOKIES: [ string, "moz_cookies", string[] ][] = [
    [ "id", "moz_cookies", [ "id" ] ],
    [ "originAttributes", "moz_cookies", [ "originAttributes" ] ],
    [ "inBrowserElement", "moz_cookies", [ "inBrowserElement" ] ],
    [ "sameSite", "moz_cookies", [ "sameSite" ] ],
    [ "schemeMap", "moz_cookies", [ "schemeMap" ] ],
    [ "name", "moz_cookies", [ "name" ] ],
    [ "value", "moz_cookies", [ "value" ] ],
    [ "path", "moz_cookies", [ "path" ] ],
    [ "expiry", "moz_cookies", [ "expiry" ] ],
    [ "isSecure", "moz_cookies", [ "isSecure" ] ],
    [ "isHttpOnly", "moz_cookies", [ "isHttpOnly" ] ],
    [ "host", "moz_cookies", [ "host", "baseDomain" ] ],
    [ "lastAccessed", "moz_cookies", [ "lastAccessed" ] ],
    [ "creationTime", "moz_cookies", [ "creationTime" ] ],
];

const REQUIRED_COOKIES = new Set([ "id", "host", "name" ]);

const FAVICONS: [ string, "moz_icons", string[] ][] = [
    [ "icon_url", "moz_icons", [ "icon_url" ] ],
    [ "expire_ms", "moz_icons", [ "expire_ms" ] ],
];

const REQUIRED_FAVICONS = new Set([ "icon_url" ]);

const STORAGE: [ string, "origin", string[] ][] = [
    [ "repository_id", "origin", [ "repository_id" ] ],
    [ "suffix", "origin", [ "suffix" ] ],
    [ "group_", "origin", [ "group_" ] ],
    [ "origin", "origin", [ "origin" ] ],
    [ "client_usages", "origin", [ "client_usages" ] ],
    [ "usage", "origin", [ "usage" ] ],
    [ "last_access_time", "origin", [ "last_access_time" ] ],
    [ "accessed", "origin", [ "accessed" ] ],
    [ "persisted", "origin", [ "persisted" ] ],
];

const REQUIRED_STORAGE = new Set<string>();

const FORM_HISTORY: [ string, "moz_formhistory" | "moz_sources", string[] ][] = [
    [ "fieldname", "moz_formhistory", [ "fieldname" ] ],
    [ "value", "moz_formhistory", [ "value" ] ],
    [ "timesUsed", "moz_formhistory", [ "timesUsed" ] ],
    [ "firstUsed", "moz_formhistory", [ "firstUsed" ] ],
    [ "lastUsed", "moz_formhistory", [ "lastUsed" ] ],
    [ "guid", "moz_formhistory", [ "guid" ] ],
    [ "source", "moz_sources", [ "source" ] ],
];

const REQUIRED_FORM_HISTORY = new Set([ "fieldname", "value" ]);

const PERMISSIONS: [ string, "moz_perms", string[] ][] = [
    [ "id", "moz_perms", [ "id" ] ],
    [ "origin", "moz_perms", [ "origin", "host" ] ],
    [ "type", "moz_perms", [ "type" ] ],
    [ "permission", "moz_perms", [ "permission" ] ],
    [ "expireType", "moz_perms", [ "expireType" ] ],
    [ "expireTime", "moz_perms", [ "expireTime" ] ],
    [ "modificationTime", "moz_perms", [ "modificationTime" ] ],
];

const REQUIRED_PERMISSIONS = new Set([ "id", "origin" ]);

/**
 * Get FireFox history for users
 * @param sql SQL query to running
 * @param unfold Whether to enable URL unfolding
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxHistory`
 */
export function firefoxHistory(unfold: boolean, protocol: AccessorProtocol, profiles: FirefoxProfiles[], offset: number, limit: number): FirefoxHistory[] {
    const hits: FirefoxHistory[] = [];
    const client = unfold ? new Unfold() : undefined;

    for (const profile of profiles) {
        const file = profile.tree.file("places.sqlite");
        if (file instanceof FileError) {
            continue;
        }

        const sql = historySql(profile, file, protocol, limit, offset);
        if (sql === undefined) {
            continue;
        }

        const data = query(profile, file, sql, protocol);
        if (data instanceof ApplicationError) {
            continue;
        }

        // Loop through history rows
        for (const entry of data.rows) {
            const history_row: FirefoxHistory = {
                moz_places_id: entry[ "moz_places_id" ] as number ?? 0,
                url: entry[ "url" ] as string ?? "",
                title: entry[ "title" ] as string ?? "",
                rev_host: entry[ "rev_host" ] as string ?? "",
                visit_count: entry[ "visit_count" ] as number ?? 0,
                hidden: entry[ "hidden" ] as number ?? 0,
                typed: entry[ "typed" ] as number ?? 0,
                frequency: entry[ "frequency" ] as number ?? 0,
                last_visit_date: unixEpochToISO(
                    entry[ "last_visit_date" ] as bigint ?? 0
                ),
                guid: entry[ "guid" ] as string ?? "",
                foreign_count: entry[ "foreign_count" ] as number ?? 0,
                url_hash: entry[ "url_hash" ] as number ?? 0,
                description: entry[ "description" ] as string ?? "",
                preview_image_url: entry[ "preview_image_url" ] as string ?? "",
                prefix: entry[ "prefix" ] as string ?? "",
                host: entry[ "host" ] as string ?? "",
                unfold: undefined,
                evidence: data.evidence,
                message: entry[ "url" ] as string ?? "",
                datetime: unixEpochToISO(
                    entry[ "last_visit_date" ] as bigint ?? 0
                ),
                timestamp_desc: "URL Visited",
                artifact: "URL History",
                data_type: "application:firefox:history:entry",
                version: profile.version,
            };

            if (client !== undefined && history_row.url !== null && history_row.url !== "") {
                const status = client.parseUrl(history_row.url);
                if (!(status instanceof UnfoldError)) {
                    history_row.unfold = status;
                }
            }

            hits.push(history_row);
        }
    }

    return hits;
}

function historySql(profile: FirefoxProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const places = columns(profile, file, "moz_places", protocol);
    const origins = columns(profile, file, "moz_origins", protocol);
    const joined = places.has("origin_id") && origins.has("id");

    const fields = joined
        ? HISTORY.filter((field) => field[ 0 ] !== "frequency")
        : HISTORY.filter((field) => field[ 1 ] === "moz_places");

    const selected = resolve(fields, REQUIRED_HISTORY, (table: string, column: string) => (table === "moz_places" ? places : origins).has(column));
    if (selected === undefined) {
        return selected;
    }

    if (joined) {
        selected.push("moz_origins.frecency AS frequency");
        return `SELECT ${selected.join(", ")} FROM moz_places JOIN moz_origins ON moz_places.origin_id = moz_origins.id ORDER BY moz_places_id LIMIT ${limit} OFFSET ${offset}`;
    }

    return `SELECT ${selected.join(", ")} FROM moz_places ORDER BY moz_places_id LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Get FireFox downloads for users
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxDownloads` or `ApplicationError`
 */
export function firefoxDownloads(protocol: AccessorProtocol, profiles: FirefoxProfiles[], offset: number, limit: number): FirefoxDownloads[] {
    const hits: FirefoxDownloads[] = [];
    for (const profile of profiles) {
        const file = profile.tree.file("places.sqlite");
        if (file instanceof FileError) {
            continue;
        }

        const sql = downloadsSql(profile, file, protocol, limit, offset);
        if (sql === undefined) {
            continue;
        }

        const data = query(profile, file, sql, protocol);
        if (data instanceof ApplicationError) {
            continue;
        }

        for (const entry of data.rows) {
            let meta: { state?: number; deleted?: boolean; endTime?: number; fileSize?: number; } = {};
            try {
                meta = JSON.parse(entry[ "metadata" ] as string ?? "{}");
            } catch (err) {
                console.warn(`Could not parse download metadata for ${entry[ "url" ]}: ${err}`);
            }
            const download_row: FirefoxDownloads = {
                id: entry[ "downloads_id" ] as number ?? 0,
                download_type: entry[ "type" ] as number ?? 0,
                date_added: unixEpochToISO(
                    entry[ "dateAdded" ] as bigint ?? 0
                ),
                last_modified: unixEpochToISO(
                    entry[ "lastModified" ] as bigint ?? 0
                ),
                evidence: data.evidence,
                message: "",
                datetime: unixEpochToISO(
                    entry[ "dateAdded" ] as bigint ?? 0
                ),
                timestamp_desc: "File Download Start",
                artifact: "File Download",
                data_type: "application:firefox:downloads:entry",
                moz_places_id: entry[ "moz_places_id" ] as number ?? 0,
                url: entry[ "url" ] as string ?? "",
                title: entry[ "title" ] as string ?? "",
                rev_host: entry[ "rev_host" ] as string ?? "",
                visit_count: entry[ "visit_count" ] as number ?? 0,
                hidden: entry[ "hidden" ] as number ?? 0,
                typed: entry[ "typed" ] as number ?? 0,
                frequency: entry[ "frequency" ] as number ?? 0,
                last_visit_date: unixEpochToISO(
                    entry[ "last_visit_date" ] as bigint ?? 0
                ),
                size: meta.fileSize ?? 0,
                state: meta.state ?? 0,
                end_time: unixEpochToISO(meta.endTime ?? 0),
                deleted: meta.deleted ?? false,
                destination: entry[ "destination" ] as string ?? "",
                guid: entry[ "guid" ] as string ?? "",
                foreign_count: entry[ "foreign_count" ] as number ?? 0,
                url_hash: entry[ "url_hash" ] as number ?? 0,
                description: entry[ "description" ] as string ?? "",
                preview_image_url: entry[ "preview_image_url" ] as string ?? "",
                version: profile.version,
            };
            download_row.message = `File download from: ${download_row.url}`;
            hits.push(download_row);
        }
    }

    return hits;
}

function downloadsSql(profile: FirefoxProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const places = columns(profile, file, "moz_places", protocol);
    const annos = columns(profile, file, "moz_annos", protocol);
    const attributes = columns(profile, file, "moz_anno_attributes", protocol);
    const ready = [ "content", "dateAdded", "lastModified", "id", "place_id", "anno_attribute_id" ].every((column) => annos.has(column)) && attributes.has("name") && attributes.has("id");

    if (!ready) {
        return undefined;
    }

    const selected = resolve(DOWNLOAD_PLACES, REQUIRED_DOWNLOADS, (_table: string, column: string) => places.has(column));
    if (selected === undefined) {
        return undefined;
    }

    return `SELECT ${selected.join(", ")},
        MAX(CASE WHEN moz_anno_attributes.name = 'downloads/destinationFileURI' THEN moz_annos.content END) AS destination,
        MAX(CASE WHEN moz_anno_attributes.name = 'downloads/metaData' THEN moz_annos.content END) AS metadata,
        MIN(moz_annos.dateAdded) AS dateAdded,
        MAX(moz_annos.lastModified) AS lastModified,
        MIN(moz_annos.id) AS downloads_id
        FROM moz_annos
        JOIN moz_places ON moz_annos.place_id = moz_places.id
        JOIN moz_anno_attributes ON moz_annos.anno_attribute_id = moz_anno_attributes.id
        WHERE moz_anno_attributes.name IN ('downloads/destinationFileURI', 'downloads/metaData')
        GROUP BY moz_annos.place_id
        ORDER BY downloads_id
        LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Get FireFox cookies for users
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxCookies` or `ApplicationError`
 */
export function firefoxCookies(protocol: AccessorProtocol, profiles: FirefoxProfiles[], offset: number, limit: number): FirefoxCookies[] {
    const cookies: FirefoxCookies[] = [];
    for (const profile of profiles) {
        const file = profile.tree.file("cookies.sqlite");
        if (file instanceof FileError) {
            continue;
        }

        const sql = cookiesSql(profile, file, protocol, limit, offset);
        if (sql === undefined) {
            continue;
        }

        const data = query(profile, file, sql, protocol);
        if (data instanceof ApplicationError) {
            continue;
        }

        for (const entry of data.rows) {
            const cookie_entry: FirefoxCookies = {
                id: entry[ "id" ] as number,
                origin_attributes: entry[ "originAttributes" ] as string,
                in_browser_element: !!(entry[ "inBrowserElement" ] as number),
                same_site: !!(entry[ "sameSite" ] as number),
                scheme_map: entry[ "schemeMap" ] as number,
                name: entry[ "name" ] as string ?? "",
                value: entry[ "value" ] as string ?? "",
                path: entry[ "path" ] as string ?? "",
                expiry: unixEpochToISO(
                    (entry[ "expiry" ] as bigint ?? 0)
                ),
                is_secure: !!(entry[ "isSecure" ] as number ?? 0),
                is_http_only: !!(entry[ "isHttpOnly" ] as number ?? 0),
                host: entry[ "host" ] as string ?? "",
                evidence: data.evidence,
                message: "",
                datetime: unixEpochToISO(
                    entry[ "expiry" ] as bigint ?? 0
                ),
                timestamp_desc: "Cookie Expires",
                artifact: "Website Cookie",
                data_type: "application:firefox:cookies:entry",
                last_accessed: unixEpochToISO(
                    (entry[ "lastAccessed" ] as bigint ?? 0)
                ),
                creation_time: unixEpochToISO(
                    (entry[ "creationTime" ] as bigint ?? 0)
                ),
                version: profile.version,
            };

            cookie_entry.message = `Cookie from ${cookie_entry.host} | Value: ${cookie_entry.value}`;
            cookies.push(cookie_entry);
        }
    }

    return cookies;
}

function cookiesSql(profile: FirefoxProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const cookies = columns(profile, file, "moz_cookies", protocol);
    const selected = resolve(COOKIES, REQUIRED_COOKIES, (_table: string, column: string) => cookies.has(column));
    if (selected === undefined) {
        return undefined;
    }
    return `SELECT ${selected.join(", ")} FROM moz_cookies ORDER BY id LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Get FireFox favicons for urls
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxFavicons` or `ApplicationError`
 */
export function firefoxFavicons(protocol: AccessorProtocol, profiles: FirefoxProfiles[], offset: number, limit: number): FirefoxFavicons[] {
    const favicons: FirefoxFavicons[] = [];
    for (const profile of profiles) {
        const file = profile.tree.file("favicons.sqlite");
        if (file instanceof FileError) {
            continue;
        }

        const sql = faviconsSql(profile, file, protocol, limit, offset);
        if (sql === undefined) {
            continue;
        }

        const data = query(profile, file, sql, protocol);
        if (data instanceof ApplicationError) {
            continue;
        }

        for (const entry of data.rows) {
            const fav_entry: FirefoxFavicons = {
                icon_url: entry[ "icon_url" ] as string,
                expires: unixEpochToISO(entry[ "expire_ms" ] as number),
                evidence: data.evidence,
                datetime: unixEpochToISO(entry[ "expire_ms" ] as number),
                timestamp_desc: "Favicon Expires",
                artifact: "URL Favicon",
                data_type: "application:firefox:favicons:entry",
                message: `Favicon: ${entry[ "icon_url" ]}`,
                version: profile.version,
            };

            favicons.push(fav_entry);
        }
    }

    return favicons;
}

function faviconsSql(profile: FirefoxProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const icons = columns(profile, file, "moz_icons", protocol);
    const selected = resolve(FAVICONS, REQUIRED_FAVICONS, (_table: string, column: string) => icons.has(column));
    if (selected === undefined) {
        return undefined;
    }

    return `SELECT ${selected.join(", ")} FROM moz_icons ORDER BY id LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Get FireFox storage info
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxStorage` or `ApplicationError`
 */
export function firefoxStorage(protocol: AccessorProtocol, profiles: FirefoxProfiles[], offset: number, limit: number): FirefoxStorage[] {
    const storage: FirefoxStorage[] = [];
    for (const profile of profiles) {
        const file = profile.tree.file("storage.sqlite");
        if (file instanceof FileError) {
            continue;
        }

        const sql = storageSql(profile, file, protocol, limit, offset);
        if (sql === undefined) {
            continue;
        }

        const data = query(profile, file, sql, protocol);
        if (data instanceof ApplicationError) {
            continue;
        }

        for (const entry of data.rows) {
            const fav_entry: FirefoxStorage = {
                evidence: data.evidence,
                repository: getRepo(entry[ "repository_id" ] as number),
                group: entry[ "group_" ] as string,
                origin: entry[ "origin" ] as string,
                client_usages: entry[ "client_usages" ] as string,
                last_access: unixEpochToISO(entry[ "last_access_time" ] as number),
                accessed: entry[ "accessed" ] as number,
                persisted: entry[ "persisted" ] as number,
                suffix: entry[ "suffix" ] as string ?? undefined,
                datetime: unixEpochToISO(entry[ "last_access_time" ] as number),
                timestamp_desc: "Website Storage Last Accessed",
                artifact: "Website Storage",
                data_type: "application:firefox:storage:entry",
                message: `Storage for ${entry[ "origin" ]}`,
                version: profile.version,
            };

            storage.push(fav_entry);
        }
    }

    return storage;
}

function storageSql(profile: FirefoxProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const origin = columns(profile, file, "origin", protocol);
    if (origin.size === 0) {
        return undefined;
    }

    const selected = resolve(STORAGE, REQUIRED_STORAGE, (_table: string, column: string) => origin.has(column));
    if (selected === undefined || selected.length === 0) {
        return undefined;
    }

    const order = [ "repository_id", "origin" ].filter((column) => origin.has(column));
    const orderBy = order.length === 0 ? "" : ` ORDER BY ${order.join(", ")}`;
    return `SELECT ${selected.join(", ")} FROM origin${orderBy} LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Determine the repository type
 * @param id Repo ID
 * @returns Return `Repository` value
 */
function getRepo(id: number): Respository {
    switch (id) {
        case 1: return Respository.Temporary;
        case 0: return Respository.Persistent;
        case 2: return Respository.Default;
        case 3: return Respository.Private;
        default: return Respository.Unknown;
    }
}

/**
 * Get FireFox form history info
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxFormHistory` or `ApplicationError`
 */
export function firefoxFormhistory(protocol: AccessorProtocol, profiles: FirefoxProfiles[], offset: number, limit: number): FirefoxFormHistory[] {
    const values: FirefoxFormHistory[] = [];
    for (const profile of profiles) {
        const file = profile.tree.file("formhistory.sqlite");
        if (file instanceof FileError) {
            continue;
        }

        const sql = formHistorySql(profile, file, protocol, limit, offset);
        if (sql === undefined) {
            continue;
        }

        const data = query(profile, file, sql, protocol);
        if (data instanceof ApplicationError) {
            continue;
        }

        for (const entry of data.rows) {
            const form: FirefoxFormHistory = {
                timestamp_desc: "Last Searched",
                artifact: "Form History",
                data_type: "application:firefox:formhistory:entry",
                datetime: unixEpochToISO(entry[ "lastUsed" ] as bigint ?? 0),
                message: `Form search for '${entry[ "value" ] ?? ""}'`,
                version: profile.version,
                evidence: data.evidence,
                search_term: entry[ "value" ] as string ?? "",
                last_used: unixEpochToISO(entry[ "lastUsed" ] as bigint ?? 0),
                first_used: unixEpochToISO(entry[ "firstUsed" ] as bigint ?? 0),
                fieldname: entry[ "fieldname" ] as string ?? "",
                guid: entry[ "guid" ] as string ?? "",
                times_used: entry[ "timesUsed" ] as number ?? "",
                source: entry[ "source" ] as string ?? ""
            };
            values.push(form);
        }
    }

    return values;
}

function formHistorySql(profile: FirefoxProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const history = columns(profile, file, "moz_formhistory", protocol);
    const sources = columns(profile, file, "moz_sources", protocol);
    const fields = sources.has("id") && sources.has("source") ? FORM_HISTORY : FORM_HISTORY.filter((field) => field[ 1 ] === "moz_formhistory");
    const selected = resolve(fields, REQUIRED_FORM_HISTORY, (table, column) => (table === "moz_formhistory" ? history : sources).has(column));

    if (selected === undefined) {
        return undefined;
    }

    if (sources.has("id") && sources.has("source")) {
        return `SELECT ${selected.join(", ")} FROM moz_formhistory LEFT JOIN moz_history_to_sources ON moz_history_to_sources.history_id = moz_formhistory.id LEFT JOIN moz_sources ON moz_history_to_sources.source_id = moz_sources.id ORDER BY moz_formhistory.id LIMIT ${limit} OFFSET ${offset}`;
    }

    return `SELECT ${selected.join(", ")} FROM moz_formhistory ORDER BY moz_formhistory.id LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Function to extract permissions entries
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxPermissions`
 */
export function firefoxPermissions(protocol: AccessorProtocol, profiles: FirefoxProfiles[], offset: number, limit: number): FirefoxPermissions[] {
    const values: FirefoxPermissions[] = [];
    for (const profile of profiles) {
        const file = profile.tree.file("permissions.sqlite");
        if (file instanceof FileError) {
            continue;
        }

        const sql = permissionsSql(profile, file, protocol, limit, offset);
        if (sql === undefined) {
            continue;
        }

        const data = query(profile, file, sql, protocol);
        if (data instanceof ApplicationError) {
            continue;
        }

        for (const entry of data.rows) {
            const form: FirefoxPermissions = {
                timestamp_desc: "Modified",
                artifact: "Browser Permission",
                data_type: "application:firefox:permissions:entry",
                datetime: unixEpochToISO(entry[ "modificationTime" ] as bigint ?? 0),
                message: `Permission '${entry[ "type" ] as string ?? ""}' granted to '${entry[ "origin" ] as string ?? ""}'`,
                version: profile.version,
                evidence: data.evidence,
                url: entry[ "origin" ] as string ?? "",
                type: entry[ "type" ] as string ?? "",
                permission_type: permissionType(entry[ "permission" ] as number ?? 0),
                expire_type: expireType(entry[ "expireType" ] as number ?? 0),
                expire_time: unixEpochToISO(entry[ "expireTime" ] as bigint ?? 0),
                modified: unixEpochToISO(entry[ "modificationTime" ] as bigint ?? 0),
                id: entry[ "id" ] as number ?? 0,
            };
            values.push(form);
        }
    }
    return values;
}

function permissionsSql(profile: FirefoxProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const perms = columns(profile, file, "moz_perms", protocol);
    const selected = resolve(PERMISSIONS, REQUIRED_PERMISSIONS, (_table: string, column: string) => perms.has(column));
    if (selected === undefined) {
        return undefined;
    }

    return `SELECT ${selected.join(", ")} FROM moz_perms ORDER BY id LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Determine permission type
 * @param type Permission type value
 * @returns `PermissionType`
 */
function permissionType(type: number): PermissionType {
    switch (type) {
        case 1: return PermissionType.Temporary;
        case 2: return PermissionType.Allowed;
        case 3: return PermissionType.Blocked;
        default: return PermissionType.Unknown;
    }
}

/**
 * Determine expiration type
 * @param type Expiration type
 * @returns `PermissionExpire`
 */
function expireType(type: number): PermissionExpire {
    switch (type) {
        case 0: return PermissionExpire.Never;
        case 1: return PermissionExpire.Session;
        case 2: return PermissionExpire.Time;
        default: return PermissionExpire.Unknown;
    }
}

/**
 * Function to search for columns in a database table
 * @param profile `FirefoxProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @returns `Set` of columns available
 */
function columns(profiles: FirefoxProfiles, file: FileEntry, table: string, protocol: AccessorProtocol): Set<string> {
    const key = `${file.meta.display_path}|${table}`;
    const cached = TABLE_SCHEMA.get(key);

    if (cached !== undefined) {
        return cached;
    }

    const rows = query(profiles, file, `PRAGMA table_info(${table})`, protocol);
    const found = new Set(rows instanceof ApplicationError
        ? []
        : rows.rows.map((row) => row[ "name" ] as string));
    TABLE_SCHEMA.set(key, found);

    return found;
}

/**
 * Function to identify columns available to query
 * @param fields Database schema to use to map columns to consistent fields
 * @param required `Set` object listing required columns
 * @param present Callback function to identify if a column is present
 * @returns List of available columns or `undefined`
 */
function resolve(fields: [ string, string, string[] ][], required: Set<string>, present: (table: string, column: string) => boolean): string[] | undefined {
    const selected: string[] = [];
    for (const [ name, table, candidates ] of fields) {
        const column = candidates.find((candidate) => present(table, candidate));
        if (column === undefined) {
            // Missing required column
            if (required.has(name)) {
                console.error(`Missing column: '${name}'`);
                return undefined;
            }
            continue;
        }

        selected.push(column === name ? `${table}.${column}` : `${table}.${column} AS ${name}`);
    }

    return selected;
}

/**
 * Function to query sqlite database file
 * @param profile `FirefoxProfiles` object
 * @param name Name of sqlite file
 * @param sql SQL query to execute
 * @param protocol `AccessorProtocol` to use
 * @returns DB rows and source database evidence or `ApplicationError`
 */
function query(profile: FirefoxProfiles, file: FileEntry, sql: string, protocol: AccessorProtocol): { evidence: string; rows: Record<string, unknown>[]; } | ApplicationError {
    const evidence = file.meta.display_path;

    if (protocol === AccessorProtocol.Host) {
        const rows = querySqlite(file.meta.full_path, sql);
        return rows instanceof ApplicationError ? rows : { evidence, rows };
    }

    let db = profile.database.get(file.meta.filename);
    if (db === undefined) {
        const opened = Sqlite.fromHandle(file.handle);
        if (opened instanceof ApplicationError) {
            console.warn(`Could not open ${file.meta.filename} from ${evidence}: ${opened}`);
        }

        db = opened instanceof ApplicationError ? null : opened;
        profile.database.set(file.meta.filename, db);
    }

    if (db === null) {
        return new ApplicationError(`SQLITE`, `could not open ${evidence}. Database is null for ${file.meta.filename}`);
    }

    const rows = db.query(sql);
    return rows instanceof ApplicationError ? rows : { evidence, rows };
}