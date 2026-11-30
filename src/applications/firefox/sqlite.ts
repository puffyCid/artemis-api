import { FirefoxCookies, FirefoxDownloads, FirefoxFavicons, FirefoxFormHistory, FirefoxHistory, FirefoxPermissions, FirefoxProfiles, FirefoxStorage, PermissionExpire, PermissionType, Respository } from "../../../types/applications/firefox";
import { AccessorProtocol } from "../../../types/filesystem/accessor";
import { FileError } from "../../filesystem/errors";
import { unixEpochToISO } from "../../time/conversion";
import { Unfold } from "../../unfold/client";
import { UnfoldError } from "../../unfold/error";
import { ApplicationError } from "../errors";
import { querySqlite, Sqlite } from "../sqlite";

/**
 * Get FireFox history for users
 * @param sql SQL query to running
 * @param unfold Whether to enable URL unfolding
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxHistory`
 */
export function firefoxHistory(sql: string, unfold: boolean, protocol: AccessorProtocol, profiles: FirefoxProfiles[]): FirefoxHistory[] {
    const hits: FirefoxHistory[] = [];
    const client = unfold ? new Unfold() : undefined;

    for (const profile of profiles) {
        const data = query(profile, "places.sqlite", sql, protocol);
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

/**
 * Get FireFox downloads for users
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxDownloads` or `ApplicationError`
 */
export function firefoxDownloads(sql: string, protocol: AccessorProtocol, profiles: FirefoxProfiles[]): FirefoxDownloads[] {
    const hits: FirefoxDownloads[] = [];
    for (const profile of profiles) {
        const data = query(profile, "places.sqlite", sql, protocol);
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
                place_id: entry[ "place_id" ] as number ?? 0,
                content: entry[ "content" ] as string ?? "",
                download_type: entry[ "type" ] as number ?? 0,
                date_added: unixEpochToISO(
                    entry[ "dateAdded" ] as bigint ?? 0
                ),
                last_modified: unixEpochToISO(
                    entry[ "lastModified" ] as bigint ?? 0
                ),
                name: entry[ "name" ] as string ?? "",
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

/**
 * Get FireFox cookies for users
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxCookies` or `ApplicationError`
 */
export function firefoxCookies(sql: string, protocol: AccessorProtocol, profiles: FirefoxProfiles[]): FirefoxCookies[] {
    const cookies: FirefoxCookies[] = [];
    for (const profile of profiles) {
        const data = query(profile, "cookies.sqlite", sql, protocol);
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

/**
 * Get FireFox favicons for urls
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxFavicons` or `ApplicationError`
 */
export function firefoxFavicons(sql: string, protocol: AccessorProtocol, profiles: FirefoxProfiles[]): FirefoxFavicons[] {
    const favicons: FirefoxFavicons[] = [];
    for (const profile of profiles) {
        const data = query(profile, "favicons.sqlite", sql, protocol);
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

/**
 * Get FireFox storage info
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxFavicons` or `ApplicationError`
 */
export function firefoxStorage(sql: string, protocol: AccessorProtocol, profiles: FirefoxProfiles[]): FirefoxStorage[] {
    const storage: FirefoxStorage[] = [];
    for (const profile of profiles) {
        const data = query(profile, "storage.sqlite", sql, protocol);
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
export function firefoxFormhistory(sql: string, protocol: AccessorProtocol, profiles: FirefoxProfiles[]): FirefoxFormHistory[] {
    const values: FirefoxFormHistory[] = [];
    for (const profile of profiles) {
        const data = query(profile, "formhistory.sqlite", sql, protocol);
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

/**
 * Function to extract permissions entries
 * @param sql SQL query to running
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `FirefoxProfiles`
 * @returns Array of `FirefoxPermissions`
 */
export function firefoxPermissions(sql: string, protocol: AccessorProtocol, profiles: FirefoxProfiles[]): FirefoxPermissions[] {
    const values: FirefoxPermissions[] = [];
    for (const profile of profiles) {
        const data = query(profile, "permissions.sqlite", sql, protocol);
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
 * Function to query sqlite database file
 * @param profile `FirefoxProfiles` object
 * @param name Name of sqlite file
 * @param sql SQL query to execute
 * @param protocol `AccessorProtocol` to use
 * @returns DB rows and source database evidence or `ApplicationError`
 */
function query(profile: FirefoxProfiles, name: string, sql: string, protocol: AccessorProtocol): { evidence: string; rows: Record<string, unknown>[]; } | ApplicationError {
    const file = profile.tree.file(name);
    if (file instanceof FileError) {
        return new ApplicationError(`SQLITE`, `could not find ${name}: ${file}`);
    }
    const evidence = file.meta.display_path;

    if (protocol === AccessorProtocol.Host) {
        const rows = querySqlite(file.meta.full_path, sql);
        return rows instanceof ApplicationError ? rows : { evidence, rows };
    }

    let db = profile.database.get(name);
    if (db === undefined) {
        const opened = Sqlite.fromHandle(file.handle);
        if (opened instanceof ApplicationError) {
            console.warn(`Could not open ${name} from ${evidence}: ${opened}`);
        }

        db = opened instanceof ApplicationError ? null : opened;
        profile.database.set(name, db);
    }

    if (db === null) {
        return new ApplicationError(`SQLITE`, `could not open ${evidence}. Database is null for ${name}`);
    }

    const rows = db.query(sql);
    return rows instanceof ApplicationError ? rows : { evidence, rows };
}