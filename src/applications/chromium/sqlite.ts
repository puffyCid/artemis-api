import { ChromiumProfiles, ChromiumHistory, ChromiumDownloads, ChromiumCookies, ChromiumAutofill, ChromiumLogins, ChromiumDips, ChromiumCookieType, ChromiumFavicons, ChromiumShortcuts, ShortcutType } from "../../../types/applications/chromium";
import { AccessorProtocol, FileEntry } from "../../../types/filesystem/accessor";
import { FileError } from "../../filesystem/errors";
import { isFileEntry } from "../../filesystem/tree";
import { unixEpochToISO, webkitToIso } from "../../time/conversion";
import { Unfold } from "../../unfold/client";
import { UnfoldError } from "../../unfold/error";
import { ApplicationError } from "../errors";
import { querySqlite, Sqlite } from "../sqlite";

const TABLE_SCHEMA = new Map<string, Set<string>>();
const DEFAULT_TIMESTAMP = "1970-01-01T00:00:00.000Z";


/**
 * Required history columns that must be present
 * 
 * Schema: Array of `[ string, "urls" | "visits", string[] ]`
 * 
 * Composed of:
 * 1. consistent column/key name. Ex: "title"
 * 2. Target table.
 * 3. Possible column names from the table. Ex: `["title", "page_title"]` get mapped to key `title`
 * 
 * These required columns all map to a consistent name. If the table column name changes 
 * we can just append to the new name to the string array `string[]`
 * 
 * For example: if the column 'title" gets renamed to "url_title" 
 * we just append `url_title` to the array:
 * 
 * `[ "title", [ "url_title", "title" ] ]`
 */
const HISTORY: [ string, "urls" | "visits", string[] ][] = [
    [ "id", "urls", [ "id" ] ],
    [ "url", "urls", [ "url" ] ],
    [ "title", "urls", [ "title" ] ],
    [ "visit_count", "urls", [ "visit_count" ] ],
    [ "typed_count", "urls", [ "typed_count" ] ],
    [ "last_visit_time", "urls", [ "last_visit_time" ] ],
    [ "hidden", "urls", [ "hidden" ] ],
    [ "visits_id", "visits", [ "id" ] ],
    [ "visit_time", "visits", [ "visit_time" ] ],
    [ "visit_duration", "visits", [ "visit_duration" ] ],
    [ "from_visit", "visits", [ "from_visit" ] ],
    [ "transition", "visits", [ "transition" ] ],
    [ "segment_id", "visits", [ "segment_id" ] ],
    [ "opener_visit", "visits", [ "opener_visit" ] ],
];

/**
 * Required columns for the history database
 */
const REQUIRED_HISTORY = new Set([ "id", "visits_id" ]);

const DOWNLOADS: [ string, "downloads" | "downloads_url_chains", string[] ][] = [
    [ "downloads_id", "downloads", [ "id" ] ],
    [ "guid", "downloads", [ "guid" ] ],
    [ "current_path", "downloads", [ "current_path" ] ],
    [ "target_path", "downloads", [ "target_path" ] ],
    [ "start_time", "downloads", [ "start_time" ] ],
    [ "received_bytes", "downloads", [ "received_bytes" ] ],
    [ "total_bytes", "downloads", [ "total_bytes" ] ],
    [ "state", "downloads", [ "state" ] ],
    [ "danger_type", "downloads", [ "danger_type" ] ],
    [ "interrupt_reason", "downloads", [ "interrupt_reason" ] ],
    [ "hash", "downloads", [ "hash" ] ],
    [ "end_time", "downloads", [ "end_time" ] ],
    [ "opened", "downloads", [ "opened" ] ],
    [ "last_access_time", "downloads", [ "last_access_time" ] ],
    [ "transient", "downloads", [ "transient" ] ],
    [ "referrer", "downloads", [ "referrer" ] ],
    [ "site_url", "downloads", [ "site_url" ] ],
    [ "tab_url", "downloads", [ "tab_url" ] ],
    [ "tab_referrer_url", "downloads", [ "tab_referrer_url" ] ],
    [ "http_method", "downloads", [ "http_method" ] ],
    [ "by_ext_id", "downloads", [ "by_ext_id" ] ],
    [ "by_ext_name", "downloads", [ "by_ext_name" ] ],
    [ "etag", "downloads", [ "etag" ] ],
    [ "last_modified", "downloads", [ "last_modified" ] ],
    [ "mime_type", "downloads", [ "mime_type" ] ],
    [ "original_mime_type", "downloads", [ "original_mime_type" ] ],
    [ "url", "downloads_url_chains", [ "url" ] ],
    [ "chain_index", "downloads_url_chains", [ "chain_index" ] ],
    [ "downloads_url_chain_id", "downloads_url_chains", [ "id" ] ],
];

const REQUIRED_DOWNLOADS = new Set([ "downloads_id" ]);

const COOKIES: [ string, "cookies", string[] ][] = [
    [ "creation_utc", "cookies", [ "creation_utc" ] ],
    [ "host_key", "cookies", [ "host_key" ] ],
    [ "top_frame_site_key", "cookies", [ "top_frame_site_key" ] ],
    [ "name", "cookies", [ "name" ] ],
    [ "value", "cookies", [ "value" ] ],
    [ "encrypted_value", "cookies", [ "encrypted_value" ] ],
    [ "path", "cookies", [ "path" ] ],
    [ "expires_utc", "cookies", [ "expires_utc" ] ],
    [ "last_access_utc", "cookies", [ "last_access_utc" ] ],
    [ "has_expires", "cookies", [ "has_expires" ] ],
    [ "priority", "cookies", [ "priority" ] ],
    [ "source_scheme", "cookies", [ "source_scheme" ] ],
    [ "source_port", "cookies", [ "source_port" ] ],
    [ "is_same_party", "cookies", [ "is_same_party" ] ],
    [ "last_update_utc", "cookies", [ "last_update_utc" ] ],
    [ "is_secure", "cookies", [ "is_secure", "secure" ] ],
    [ "is_httponly", "cookies", [ "is_httponly", "httponly" ] ],
    [ "is_persistent", "cookies", [ "is_persistent", "persistent" ] ],
    [ "samesite", "cookies", [ "samesite", "firstpartyonly" ] ],
];

const FAVICONS: [ string, "icon_mapping" | "favicons" | "favicon_bitmaps", string[] ][] = [
    [ "url", "favicons", [ "url" ] ],
    [ "last_updated", "favicon_bitmaps", [ "last_updated" ] ],
    [ "page_url", "icon_mapping", [ "page_url" ] ],
];

const SHORTCUTS: [ string, "omni_box_shortcuts", string[] ][] = [
    [ "id", "omni_box_shortcuts", [ "id" ] ],
    [ "text", "omni_box_shortcuts", [ "text" ] ],
    [ "fill_into_edit", "omni_box_shortcuts", [ "fill_into_edit" ] ],
    [ "url", "omni_box_shortcuts", [ "url" ] ],
    [ "contents", "omni_box_shortcuts", [ "contents" ] ],
    [ "description", "omni_box_shortcuts", [ "description" ] ],
    [ "type", "omni_box_shortcuts", [ "type" ] ],
    [ "keyword", "omni_box_shortcuts", [ "keyword" ] ],
    [ "last_access_time", "omni_box_shortcuts", [ "last_access_time" ] ]
];

const DIPS: [ string, "bounces", string[] ][] = [
    [ "site", "bounces", [ "site" ] ],
    [ "first_bounce_time", "bounces", [ "first_bounce_time" ] ],
    [ "last_bounce_time", "bounces", [ "last_bounce_time" ] ],
    [ "first_site_storage_time", "bounces", [ "first_site_storage_time" ] ],
    [ "last_site_storage_time", "bounces", [ "last_site_storage_time" ] ],
    [ "first_stateful_bounce_time", "bounces", [ "first_stateful_bounce_time" ] ],
    [ "last_stateful_bounce_time", "bounces", [ "last_stateful_bounce_time" ] ],
    [ "first_user_interaction_time", "bounces", [ "first_user_activation_time", "first_user_interaction_time" ] ],
    [ "last_user_interaction_time", "bounces", [ "last_user_activation_time", "last_user_interaction_time" ] ],
    [ "first_web_authn_assertion_time", "bounces", [ "first_web_authn_assertion_time" ] ],
    [ "last_web_authn_assertion_time", "bounces", [ "last_web_authn_assertion_time" ] ],
];

const LOGINS: [ string, "logins", string[] ][] = [
    [ "id", "logins", [ "id" ] ],
    [ "origin_url", "logins", [ "origin_url" ] ],
    [ "action_url", "logins", [ "action_url" ] ],
    [ "username_element", "logins", [ "username_element" ] ],
    [ "username_value", "logins", [ "username_value" ] ],
    [ "password_element", "logins", [ "password_element" ] ],
    [ "password_value", "logins", [ "password_value" ] ],
    [ "submit_element", "logins", [ "submit_element" ] ],
    [ "signon_realm", "logins", [ "signon_realm" ] ],
    [ "date_created", "logins", [ "date_created" ] ],
    [ "blacklisted_by_user", "logins", [ "blacklisted_by_user" ] ],
    [ "scheme", "logins", [ "scheme" ] ],
    [ "password_type", "logins", [ "password_type" ] ],
    [ "times_used", "logins", [ "times_used" ] ],
    [ "form_data", "logins", [ "form_data" ] ],
    [ "display_name", "logins", [ "display_name" ] ],
    [ "icon_url", "logins", [ "icon_url" ] ],
    [ "federation_url", "logins", [ "federation_url" ] ],
    [ "skip_zero_click", "logins", [ "skip_zero_click" ] ],
    [ "generation_upload_status", "logins", [ "generation_upload_status" ] ],
    [ "possible_username_pairs", "logins", [ "possible_username_pairs" ] ],
    [ "date_last_used", "logins", [ "date_last_used" ] ],
    [ "moving_blocked_for", "logins", [ "moving_blocked_for" ] ],
    [ "date_password_modified", "logins", [ "date_password_modified" ] ],
    [ "sender_email", "logins", [ "sender_email" ] ],
    [ "sender_name", "logins", [ "sender_name" ] ],
    [ "date_received", "logins", [ "date_received" ] ],
    [ "sharing_notification_display", "logins", [ "sharing_notification_displayed", "sharing_notification_display" ] ],
    [ "keychain_identifier", "logins", [ "keychain_identifier" ] ],
    [ "sender_profile_image_url", "logins", [ "sender_profile_image_url" ] ],
];

const AUTOFILL: [ string, "autofill", string[] ][] = [
    [ "name", "autofill", [ "name" ] ],
    [ "value", "autofill", [ "value" ] ],
    [ "date_created", "autofill", [ "date_created" ] ],
    [ "date_last_used", "autofill", [ "date_last_used" ] ],
    [ "count", "autofill", [ "count" ] ],
    [ "value_lower", "autofill", [ "value_lower" ] ]
];


/**
 * Get Chromium history for users
 * @param unfold Whether to enable URL unfolding
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `ChromiumProfiles`
 * @returns Array of `ChromiumHistory`
 */
export function chromiumHistory(unfold: boolean, protocol: AccessorProtocol, profiles: ChromiumProfiles[], offset: number, limit: number): ChromiumHistory[] {
    const hits: ChromiumHistory[] = [];
    const client = unfold ? new Unfold() : undefined;

    for (const profile of profiles) {
        const matches = profile.tree.glob("*/History");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const sql = historySql(profile, entry, protocol, limit, offset);
            if (sql === undefined) {
                continue;
            }

            const data = query(profile, entry, sql, protocol);
            if (data instanceof ApplicationError) {
                continue;
            }

            for (const entry of data.rows) {
                // Check for either null or undefined ('==')
                const last_visit_time = entry[ "last_visit_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_visit_time" ] as number));
                const visit_time = entry[ "visit_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "visit_time" ] as number));

                const history_row: ChromiumHistory = {
                    id: entry[ "id" ] as number ?? 0,
                    url: entry[ "url" ] as string ?? "",
                    title: entry[ "title" ] as string ?? "",
                    visit_count: entry[ "visit_count" ] as number ?? 0,
                    typed_count: entry[ "typed_count" ] as number ?? 0,
                    last_visit_time,
                    visit_time,
                    hidden: entry[ "hidden" ] as number ?? 0,
                    visits_id: entry[ "visits_id" ] as number ?? 0,
                    from_visit: entry[ "from_visit" ] as number ?? 0,
                    transition: entry[ "transition" ] as number ?? 0,
                    segment_id: entry[ "segment_id" ] as number ?? 0,
                    visit_duration: entry[ "visit_duration" ] as number ?? 0,
                    opener_visit: entry[ "opener_visit" ] as number ?? 0,
                    unfold: undefined,
                    evidence: data.evidence,
                    version: profile.version,
                    message: entry[ "url" ] as string ?? "",
                    datetime: visit_time,
                    timestamp_desc: "URL Visited",
                    artifact: "URL History",
                    data_type: `applications:${profile.browser.toLowerCase()}:history:entry`,
                    browser: profile.browser,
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
    }

    return hits;
}

/**
 * Function to compose the Chromium history query
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @param limit How many rows to return
 * @param offset Row offset to start at 
 * @returns SQL query statement to run or `undefined`
 */
function historySql(profile: ChromiumProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const urls = columns(profile, file, "urls", protocol);
    const visits = columns(profile, file, "visits", protocol);
    const selected = resolve(HISTORY, REQUIRED_HISTORY, (table: string, column: string) => (table === "urls" ? urls : visits).has(column));
    if (selected === undefined) {
        return selected;
    }

    return `SELECT ${selected.join(", ")} FROM urls JOIN visits ON urls.id = visits.url ORDER BY visits_id LIMIT ${limit} OFFSET ${offset}`;
}


/**
 * Get Chromium downloads for users
 * @param sql SQL query to run
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `ChromiumProfiles`
 * @returns Array of `ChromiumDownloads`
 */
export function chromiumDownloads(protocol: AccessorProtocol, profiles: ChromiumProfiles[], limit: number, offset: number): ChromiumDownloads[] {
    const hits: ChromiumDownloads[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("*/History");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const sql = downloadsSql(profile, entry, protocol, limit, offset);
            if (sql === undefined) {
                continue;
            }

            const data = query(profile, entry, sql, protocol);
            if (data instanceof ApplicationError) {
                continue;
            }

            for (const entry of data.rows) {
                const start_time = entry[ "start_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "start_time" ] as number));
                const end_time = entry[ "end_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "end_time" ] as number));
                const last_access_time = entry[ "last_access_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_access_time" ] as number));
                const download_row: ChromiumDownloads = {
                    id: entry[ "downloads_id" ] as number ?? 0,
                    guid: entry[ "guid" ] as string ?? "",
                    current_path: entry[ "current_path" ] as string ?? "",
                    target_path: entry[ "target_path" ] as string ?? "",
                    start_time,
                    received_bytes: entry[ "received_bytes" ] as number ?? 0,
                    total_bytes: entry[ "total_bytes" ] as number ?? 0,
                    state: entry[ "state" ] as number ?? 0,
                    danger_type: entry[ "danger_type" ] as number ?? 0,
                    interrupt_reason: entry[ "interrupt_reason" ] as number ?? 0,
                    hash: entry[ "hash" ] as number[] ?? [],
                    end_time,
                    opened: entry[ "opened" ] as number ?? 0,
                    last_access_time,
                    transient: entry[ "transient" ] as number ?? 0,
                    referrer: entry[ "referrer" ] as string ?? "",
                    site_url: entry[ "site_url" ] as string ?? "",
                    tab_url: entry[ "tab_url" ] as string ?? "",
                    tab_referrer_url: entry[ "tab_referrer_url" ] as string ?? "",
                    http_method: entry[ "http_method" ] as string ?? "",
                    by_ext_id: entry[ "by_ext_id" ] as string ?? "",
                    by_ext_name: entry[ "by_ext_name" ] as string ?? "",
                    etag: entry[ "etag" ] as string ?? "",
                    last_modified: entry[ "last_modified" ] as string ?? "",
                    mime_type: entry[ "mime_type" ] as string ?? "",
                    original_mime_type: entry[ "original_mime_type" ] as string ?? "",
                    downloads_url_chain_id: entry[ "downloads_url_chain_id" ] as number ?? 0,
                    chain_index: entry[ "chain_index" ] as number ?? 0,
                    url: entry[ "url" ] as string ?? "",
                    evidence: data.evidence,
                    version: profile.version,
                    message: `${entry[ "url" ] as string ?? ""} | ${entry[ "target_path" ] as string ?? ""}`,
                    datetime: start_time,
                    timestamp_desc: "File Download Start",
                    artifact: "File Download",
                    data_type: `applications:${profile.browser.toLowerCase()}:downloads:entry`,
                    browser: profile.browser,
                };
                hits.push(download_row);
            }
        }
    }

    return hits;
}

/**
 * Function to compose the Chromium downloads query
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @param limit How many rows to return
 * @param offset Row offset to start at 
 * @returns SQL query statement to run or `undefined`
 */
function downloadsSql(profile: ChromiumProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const downloads = columns(profile, file, "downloads", protocol);
    const chains = columns(profile, file, "downloads_url_chains", protocol);
    const selected = resolve(DOWNLOADS, REQUIRED_DOWNLOADS, (table: string, column: string) => (table === "downloads" ? downloads : chains).has(column));
    if (selected === undefined) {
        return selected;
    }

    return `SELECT ${selected.join(", ")} FROM downloads JOIN downloads_url_chains ON downloads_url_chains.id = downloads.id ORDER BY downloads_id, chain_index LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Get Chromium cookies for users
 * @param sql SQL query to run
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `ChromiumProfiles`
 * @returns Array of `ChromiumCookies`
 */
export function chromiumCookies(protocol: AccessorProtocol, profiles: ChromiumProfiles[], limit: number, offset: number): ChromiumCookies[] {
    const hits: ChromiumCookies[] = [];
    const cookie_patterns = [ "*/Cookies", "*/Network/Cookies" ];
    for (const profile of profiles) {
        for (const pattern of cookie_patterns) {
            const matches = profile.tree.glob(pattern);
            if (matches instanceof FileError) {
                continue;
            }

            for (const entry of matches) {
                if (!isFileEntry(entry)) {
                    continue;
                }

                const sql = cookiesSql(profile, entry, protocol, limit, offset);
                if (sql === undefined) {
                    continue;
                }

                const data = query(profile, entry, sql, protocol);
                if (data instanceof ApplicationError) {
                    continue;
                }
                for (const entry of data.rows) {
                    const creation = entry[ "creation_utc" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "creation_utc" ] as number));
                    const expires = entry[ "expires_utc" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "expires_utc" ] as number));
                    const last_access = entry[ "last_access_utc" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_access_utc" ] as number));
                    const last_update = entry[ "last_update_utc" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_update_utc" ] as number));

                    const cookie_entry: ChromiumCookies = {
                        creation,
                        host_key: entry[ "host_key" ] as string ?? "",
                        top_frame_site_key: entry[ "top_frame_site_key" ] as string ?? "",
                        name: entry[ "name" ] as string | undefined ?? "",
                        value: entry[ "value" ] as string | undefined ?? "",
                        encrypted_value: entry[ "encrypted_value" ] as string,
                        path: entry[ "path" ] as string | undefined ?? "",
                        expires,
                        is_secure: !!(entry[ "is_secure" ] as number),
                        is_httponly: !!(entry[ "is_httponly" ] as number),
                        last_access,
                        has_expires: !!(entry[ "has_expires" ] as number),
                        is_persistent: !!(entry[ "is_persistent" ] as number),
                        priority: entry[ "priority" ] as number,
                        samesite: entry[ "samesite" ] as number,
                        source_scheme: entry[ "source_scheme" ] as number,
                        source_port: entry[ "source_port" ] as number,
                        is_same_party: entry[ "is_same_party" ] as number | undefined ?? 0,
                        last_update,
                        evidence: data.evidence,
                        version: profile.version,
                        message: `Cookie name: ${entry[ "name" ] as string} | value: ${entry[ "value" ] as string | undefined ?? ""}`,
                        datetime: expires,
                        timestamp_desc: "Cookie Expires",
                        artifact: "Website Cookie",
                        data_type: `applications:${profile.browser.toLowerCase()}:cookies:entry`,
                        browser: profile.browser,
                    };
                    hits.push(cookie_entry);
                }
            }
        }
    }

    return hits;
}

/**
 * Function to compose the Chromium cookies query
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @param limit How many rows to return
 * @param offset Row offset to start at 
 * @returns SQL query statement to run or `undefined`
 */
function cookiesSql(profile: ChromiumProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const cookie = columns(profile, file, "cookies", protocol);
    const selected = resolve(COOKIES, new Set(), (table: string, column: string) => (table === "cookies" ? cookie : new Set()).has(column));
    if (selected === undefined) {
        return selected;
    }

    return `SELECT ${selected.join(", ")} FROM cookies ORDER BY creation_utc LIMIT ${limit} OFFSET ${offset}`;

}

/**
 * Get Favicons for websites
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param query SQL query to run
 * @returns Array of `ChromiumFavicons`
 */
export function chromiumFavicons(protocol: AccessorProtocol, profiles: ChromiumProfiles[], limit: number, offset: number): ChromiumFavicons[] {
    const hits: ChromiumFavicons[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("*/Favicons");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const sql = faviconsSql(profile, entry, protocol, limit, offset);
            if (sql === undefined) {
                continue;
            }

            const data = query(profile, entry, sql, protocol);
            if (data instanceof ApplicationError) {
                continue;
            }

            for (const entry of data.rows) {
                const last_update = entry[ "last_updated" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_updated" ] as number));

                let url = "Favicon URL Null";
                let page_url = "Favicon Page Null";
                let message = url;
                if (typeof entry[ "url" ] === 'string') {
                    url = entry[ "url" ];
                    message = url;
                }
                if (typeof entry[ "page_url" ] === 'string') {
                    page_url = entry[ "page_url" ];
                    message = page_url;
                }

                const download_row: ChromiumFavicons = {
                    evidence: data.evidence,
                    version: profile.version,
                    page_url,
                    message: `Favicon for ${message}`,
                    datetime: last_update,
                    data_type: `applications:${profile.browser.toLowerCase()}:favicons:entry`,
                    browser: profile.browser,
                    last_update,
                    url,
                    timestamp_desc: "Favicon Updated",
                    artifact: "Website Favicon"
                };
                hits.push(download_row);
            }
        }
    }

    return hits;
}

/**
 * Function to compose the Chromium downloads query
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @param limit How many rows to return
 * @param offset Row offset to start at 
 * @returns SQL query statement to run or `undefined`
 */
function faviconsSql(profile: ChromiumProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const tables = new Map<string, Set<string>>([
        [ "favicons", columns(profile, file, "favicons", protocol) ],
        [ "icon_mapping", columns(profile, file, "icon_mapping", protocol) ],
        [ "favicon_bitmaps", columns(profile, file, "favicon_bitmaps", protocol) ],
    ]);

    const selected = resolve(FAVICONS, new Set(), (table: string, column: string) => tables.get(table)?.has(column) === true);
    if (selected === undefined) {
        return selected;
    }

    const expressions = selected.map((expression) => expression === "favicon_bitmaps.last_updated" ? "MAX(favicon_bitmaps.last_updated) AS last_updated" : expression);

    return `SELECT ${expressions.join(", ")} FROM icon_mapping JOIN favicons ON favicons.id = icon_mapping.icon_id JOIN favicon_bitmaps ON favicon_bitmaps.icon_id = favicons.id GROUP BY icon_mapping.id ORDER BY icon_mapping.id LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Get Shortcuts for websites
 * @param sql SQL query to run
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `ChromiumProfiles`
 * @returns Array of `ChromiumShortcuts`
 */
export function chromiumShortcuts(protocol: AccessorProtocol, profiles: ChromiumProfiles[], limit: number, offset: number): ChromiumShortcuts[] {
    const hits: ChromiumShortcuts[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("*/Shortcuts");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const sql = shortcutSql(profile, entry, protocol, limit, offset);
            if (sql === undefined) {
                continue;
            }

            const data = query(profile, entry, sql, protocol);
            if (data instanceof ApplicationError) {
                continue;
            }

            for (const entry of data.rows) {
                const last_update = entry[ "last_access_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_access_time" ] as number));

                let short_type = -1;
                if (typeof entry[ "type" ] === 'number') {
                    short_type = entry[ "type" ];
                }
                let url = "Shortcut URL Null";
                if (typeof entry[ "url" ] === 'string') {
                    url = entry[ "url" ];
                }
                const download_row: ChromiumShortcuts = {
                    evidence: data.evidence,
                    version: profile.version,
                    message: `Shortcut for ${url}`,
                    datetime: last_update,
                    data_type: `applications:${profile.browser.toLowerCase()}:shortcuts:entry`,
                    browser: profile.browser,
                    last_update: last_update,
                    url,
                    text: entry[ "text" ] as string | undefined ?? "",
                    contents: entry[ "contents" ] as string | undefined ?? "",
                    fill_into_edit: entry[ "fill_into_edit" ] as string | undefined ?? "",
                    shortcut_id: entry[ "id" ] as string | undefined ?? "",
                    keyword: entry[ "keyword" ] as string | undefined ?? "",
                    shortcut_type: getShortcut(short_type),
                    description: entry[ "description" ] as string | undefined ?? "",
                    timestamp_desc: "Shortcut Last Access",
                    artifact: "Website Shortcut"
                };
                hits.push(download_row);
            }
        }
    }

    return hits;
}

/**
 * Function to compose the Chromium shortcuts query
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @param limit How many rows to return
 * @param offset Row offset to start at 
 * @returns SQL query statement to run or `undefined`
 */
function shortcutSql(profile: ChromiumProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const shortcuts = columns(profile, file, "omni_box_shortcuts", protocol);
    const selected = resolve(SHORTCUTS, new Set(), (table: string, column: string) => (table === "omni_box_shortcuts" ? shortcuts : new Set()).has(column));
    if (selected === undefined) {
        return selected;
    }

    return `SELECT ${selected.join(", ")} FROM omni_box_shortcuts ORDER BY id LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Get ShortcutType for websites
 * @param value enum value of the shortcut
 */
function getShortcut(value: number): ShortcutType {
    switch (value) {
        case 0: return ShortcutType.Typed;
        case 1: return ShortcutType.History;
        case 2: return ShortcutType.HistoryTitle;
        case 3: return ShortcutType.HistoryBody;
        case 4: return ShortcutType.HistoryKeyword;
        case 5: return ShortcutType.Suggest;
        case 6: return ShortcutType.SearchUrl;
        case 7: return ShortcutType.SearchHistory;
        case 8: return ShortcutType.SearchSuggest;
        case 9: return ShortcutType.SearchSuggestEntity;
        case 10: return ShortcutType.SearchTail;
        case 11: return ShortcutType.SearchPersonalized;
        case 12: return ShortcutType.SearchProfile;
        case 13: return ShortcutType.SearchEngine;
        case 14: return ShortcutType.ExtensionApp;
        case 15: return ShortcutType.UserContact;
        case 16: return ShortcutType.Bookmark;
        case 17: return ShortcutType.SuggestPersonalized;
        case 18: return ShortcutType.Calculator;
        case 19: return ShortcutType.Clipboard;
        case 20: return ShortcutType.Voice;
        case 21: return ShortcutType.Physical;
        case 22: return ShortcutType.PhysicalOverflow;
        case 23: return ShortcutType.Tab;
        case 24: return ShortcutType.Document;
        case 25: return ShortcutType.Pedal;
        case 26: return ShortcutType.ClipboardText;
        case 27: return ShortcutType.ClipboardImage;
        case 28: return ShortcutType.TitleSuggest;
        case 29: return ShortcutType.TitleNavSuggest;
        case 30: return ShortcutType.OpenTab;
        case 31: return ShortcutType.HistoryCluster;
        case 32: return ShortcutType.Null;
        case 33: return ShortcutType.Starter;
        case 34: return ShortcutType.MostVisited;
        case 35: return ShortcutType.Repeatable;
        case 36: return ShortcutType.HistoryEmbed;
        case 37: return ShortcutType.Enterprise;
        case 38: return ShortcutType.HistoryEmbedAnswers;
        case 39: return ShortcutType.TabGroup;
        default: return ShortcutType.Unknown;
    }
}

/**
 * Determine Cookie Type. From `https://chromium.googlesource.com/chromium/src/net/+/refs/heads/main/cookies/cookie_constants.h#378`
 * @param source Cookie source_type column
 * @returns `ChromiumCookieType` enum value
 */
export function getChromiumCookieType(source: number): ChromiumCookieType {
    switch (source) {
        case 0: return ChromiumCookieType.Unknown;
        case 1: return ChromiumCookieType.Http;
        case 2: return ChromiumCookieType.Script;
        case 3: return ChromiumCookieType.Other;
        default: return ChromiumCookieType.Unknown;
    }
}


/**
 * Function to extract Autofill information from database
 * @param sql SQL query to run
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `ChromiumProfiles`
 * @returns Array of `ChromiumAutofill`
 */
export function chromiumAutofill(protocol: AccessorProtocol, profiles: ChromiumProfiles[], limit: number, offset: number): ChromiumAutofill[] {
    const hits: ChromiumAutofill[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("*/Web Data");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const sql = autofillSql(profile, entry, protocol, limit, offset);
            if (sql === undefined) {
                continue;
            }

            const data = query(profile, entry, sql, protocol);
            if (data instanceof ApplicationError) {
                continue;
            }

            for (const entry of data.rows) {
                const date_created = entry[ "date_created" ] == null ? DEFAULT_TIMESTAMP : unixEpochToISO(entry[ "date_created" ] as number);
                const date_last_used = entry[ "date_last_used" ] == null ? DEFAULT_TIMESTAMP : unixEpochToISO(entry[ "date_last_used" ] as number);

                const fill_entry: ChromiumAutofill = {
                    evidence: data.evidence,
                    date_created,
                    date_last_used,
                    count: entry[ "count" ] as number,
                    name: entry[ "name" ] as string ?? "",
                    value: entry[ "value" ] as string ?? "",
                    value_lower: entry[ "value_lower" ] as string ?? "",
                    version: profile.version,
                    message: `Autofill name: ${entry[ "name" ] as string ?? ""} | value: ${entry[ "value" ] as string ?? ""}`,
                    datetime: date_created,
                    timestamp_desc: "Autofill Created",
                    artifact: "Website Autofill",
                    data_type: `applications:${profile.browser.toLowerCase()}:autofill:entry`,
                    browser: profile.browser,
                };
                hits.push(fill_entry);
            }
        }
    }

    return hits;
}

/**
 * Function to compose the Chromium autofill query
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @param limit How many rows to return
 * @param offset Row offset to start at 
 * @returns SQL query statement to run or `undefined`
 */
function autofillSql(profile: ChromiumProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const autofill = columns(profile, file, "autofill", protocol);
    const selected = resolve(AUTOFILL, new Set(), (table: string, column: string) => (table === "autofill" ? autofill : new Set()).has(column));
    if (selected === undefined) {
        return selected;
    }

    return `SELECT ${selected.join(", ")} FROM autofill ORDER BY name LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Function to extract Autofill information from database
 * @param sql SQL query to run
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `ChromiumProfiles`
 * @returns Array of `ChromiumLogins`
 */
export function chromiumLogins(protocol: AccessorProtocol, profiles: ChromiumProfiles[], limit: number, offset: number): ChromiumLogins[] {
    const hits: ChromiumLogins[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("*/Login Data");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const sql = loginsSql(profile, entry, protocol, limit, offset);
            if (sql === undefined) {
                continue;
            }

            const data = query(profile, entry, sql, protocol);
            if (data instanceof ApplicationError) {
                continue;
            }

            // Loop through logins rows
            for (const entry of data.rows) {
                const date_created = entry[ "date_created" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "date_created" ] as number));
                const date_last_used = entry[ "date_last_used" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "date_last_used" ] as number));
                const date_password_modified = entry[ "date_password_modified" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "date_password_modified" ] as number));
                const date_received = entry[ "date_received" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "date_received" ] as number));

                const login_entry: ChromiumLogins = {
                    origin_url: entry[ "origin_url" ] as string,
                    signon_realm: entry[ "signon_realm" ] as string,
                    date_created,
                    blacklisted_by_user: entry[ "blacklisted_by_user" ] as number,
                    scheme: entry[ "scheme" ] as number,
                    id: entry[ "id" ] as number,
                    date_last_used,
                    date_password_modified,
                    sharing_notification_display: entry[ "sharing_notification_display" ] as number,
                    evidence: data.evidence,
                    action_url: entry[ "action_url" ] as string | undefined,
                    username_element: entry[ "username_element" ] as string | undefined,
                    username_value: entry[ "username_value" ] as string | undefined,
                    times_used: entry[ "times_used" ] as number | undefined,
                    icon_url: entry[ "icon_url" ] as string | undefined,
                    possible_username_pairs: entry[ "possible_username_pairs" ] as string |
                        undefined,
                    federation_url: entry[ "federation_url" ] as string | undefined,
                    generation_upload_status: entry[ "generation_upload_status" ] as number |
                        undefined,
                    sender_profile_image_url: entry[ "sender_profile_image_url" ] as string |
                        undefined,
                    password_element: entry[ "password_element" ] as string | undefined,
                    password_type: entry[ "password_type" ] as number | undefined,
                    password_value: entry[ "password_value" ] as string | undefined,
                    date_received,
                    sender_email: entry[ "sender_email" ] as string | undefined,
                    sender_name: entry[ "sender_name" ] as string | undefined,
                    skip_zero_click: entry[ "skip_zero_click" ] as number | undefined,
                    submit_element: entry[ "submit_element" ] as string | undefined,
                    display_name: entry[ "display_name" ] as string | undefined,
                    form_data: entry[ "form_data" ] as string | undefined,
                    moving_blocked_for: entry[ "moving_blocked_for" ] as string | undefined,
                    keychain_identifier: entry[ "keychain_identifier" ] as string | undefined,
                    version: profile.version,
                    message: entry[ "origin_url" ] as string,
                    datetime: date_last_used,
                    timestamp_desc: "Last Login",
                    artifact: "Website Login",
                    data_type: `applications:${profile.browser.toLowerCase()}:login:entry`,
                    browser: profile.browser,
                };
                hits.push(login_entry);
            }
        }
    }

    return hits;
}

/**
 * Function to compose the Chromium logins query
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @param limit How many rows to return
 * @param offset Row offset to start at 
 * @returns SQL query statement to run or `undefined`
 */
function loginsSql(profile: ChromiumProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const logins = columns(profile, file, "logins", protocol);
    const selected = resolve(LOGINS, new Set(), (table: string, column: string) => (table === "logins" ? logins : new Set()).has(column));
    if (selected === undefined) {
        return selected;
    }

    return `SELECT ${selected.join(", ")} FROM logins ORDER BY id LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Function to extract Detect Incidental Party State (DIPS) information from database
 * @param sql SQL query to run
 * @param protocol `AccessorProtocol` to use
 * @param profiles Array of `ChromiumProfiles`
 * @returns Array of `ChromiumDips`
 */
export function chromiumDips(protocol: AccessorProtocol, profiles: ChromiumProfiles[], limit: number, offset: number): ChromiumDips[] {
    const hits: ChromiumDips[] = [];
    for (const profile of profiles) {
        const matches = profile.tree.glob("*/DIPS");
        if (matches instanceof FileError) {
            continue;
        }

        for (const entry of matches) {
            if (!isFileEntry(entry)) {
                continue;
            }

            const sql = dipsSql(profile, entry, protocol, limit, offset);
            if (sql === undefined) {
                continue;
            }

            const data = query(profile, entry, sql, protocol);
            if (data instanceof ApplicationError) {
                continue;
            }

            // Loop through logins rows
            for (const entry of data.rows) {
                const first_bounce = entry[ "first_bounce_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "first_bounce_time" ] as number));
                const last_bounce = entry[ "last_bounce_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_bounce_time" ] as number));
                const first_site_storage = entry[ "first_site_storage_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "first_site_storage_time" ] as number));
                const first_stateful_bounce = entry[ "first_stateful_bounce_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "first_stateful_bounce_time" ] as number));
                const first_user_interaction = entry[ "first_user_interaction_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "first_user_interaction_time" ] as number));
                const first_web_authn_assertion = entry[ "first_web_authn_assertion_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "first_web_authn_assertion_time" ] as number));
                const last_site_storage = entry[ "last_site_storage_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_site_storage_time" ] as number));
                const last_stateful_bounce = entry[ "last_stateful_bounce_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_stateful_bounce_time" ] as number));
                const last_user_interaction = entry[ "last_user_interaction_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_user_interaction_time" ] as number));
                const last_web_authn_assertion = entry[ "last_web_authn_assertion_time" ] == null ? DEFAULT_TIMESTAMP : webkitToIso(BigInt(entry[ "last_web_authn_assertion_time" ] as number));

                const dips_entry: ChromiumDips = {
                    site: entry[ "site" ] as string,
                    evidence: data.evidence,
                    first_bounce,
                    last_bounce,
                    first_site_storage,
                    first_stateful_bounce,
                    first_user_interaction,
                    first_web_authn_assertion,
                    last_site_storage,
                    last_stateful_bounce,
                    last_user_interaction,
                    last_web_authn_assertion,
                    version: profile.version,
                    message: entry[ "site" ] as string,
                    datetime: first_user_interaction,
                    timestamp_desc: "First Interaction",
                    artifact: "Browser DIPS",
                    data_type: `applications:${profile.browser.toLowerCase()}:dips:entry`,
                    browser: profile.browser,
                };
                hits.push(dips_entry);
            }
        }
    }

    return hits;
}

/**
 * Function to compose the Chromium autofill query
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @param limit How many rows to return
 * @param offset Row offset to start at 
 * @returns SQL query statement to run or `undefined`
 */
function dipsSql(profile: ChromiumProfiles, file: FileEntry, protocol: AccessorProtocol, limit: number, offset: number): string | undefined {
    const dips = columns(profile, file, "bounces", protocol);
    const selected = resolve(DIPS, new Set(), (table: string, column: string) => (table === "bounces" ? dips : new Set()).has(column));
    if (selected === undefined) {
        return selected;
    }

    return `SELECT ${selected.join(", ")} FROM bounces ORDER BY site LIMIT ${limit} OFFSET ${offset}`;
}

/**
 * Function to search for columns in a database table
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param protocol `AccessorProtocol` to use
 * @returns `Set` of columns available
 */
function columns(profile: ChromiumProfiles, file: FileEntry, table: string, protocol: AccessorProtocol): Set<string> {
    const key = `${file.meta.display_path}|${table}`;
    const cached = TABLE_SCHEMA.get(key);

    if (cached !== undefined) {
        return cached;
    }

    const rows = query(profile, file, `PRAGMA table_info(${table})`, protocol);
    const found = new Set(rows instanceof ApplicationError ? [] : rows.rows.map((row) => row[ "name" ] as string));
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
 * @param profile `ChromiumProfiles` object
 * @param file `FileEntry` object
 * @param sql SQL query to execute
 * @param protocol `AccessorProtocol` to use
 * @returns DB rows and source database evidence or `ApplicationError`
 */
function query(profile: ChromiumProfiles, file: FileEntry, sql: string, protocol: AccessorProtocol): { evidence: string; rows: Record<string, unknown>[]; } | ApplicationError {
    const evidence = file.meta.display_path;
    if (protocol === AccessorProtocol.Host) {
        const rows = querySqlite(file.meta.full_path, sql);
        return rows instanceof ApplicationError ? rows : { evidence, rows };
    }

    let db = profile.database.get(file.meta.display_path);
    if (db === undefined) {
        const opened = Sqlite.fromHandle(file.handle);
        if (opened instanceof ApplicationError) {
            console.warn(`Could not open '${evidence}': ${opened}`);
        }

        db = opened instanceof ApplicationError ? null : opened;
        profile.database.set(file.meta.display_path, db);
    }

    if (db === null) {
        return new ApplicationError(`SQLITE`, `could not open ${evidence}. Database is null`);
    }

    const rows = db.query(sql);
    return rows instanceof ApplicationError ? rows : { evidence, rows };
}

/**
 * Function to test the Chromium sqlite file parsing  
 * This function should not be called unless you are developing the artemis-api  
 * Or want to validate the Chromium sqlite parsing
 */
export function testChromiumSqlite(): void {
    /*
    const path: ChromiumProfiles = {
        full_path: "../../test_data/edge",
        version: "141",
        browser: BrowserType.EDGE
    };
    let query = `SELECT 
                  urls.id AS id, 
                  urls.url AS url, 
                  title, 
                  visit_count, 
                  typed_count, 
                  last_visit_time, 
                  hidden, 
                  visits.id AS visits_id, 
                  from_visit, 
                  transition, 
                  segment_id, 
                  visit_duration, 
                  opener_visit 
                FROM 
                  urls 
                  JOIN visits ON urls.id = visits.url LIMIT 60 OFFSET 0`;

    const hist = chromiumHistory([ path ], PlatformType.Darwin, true, query);
    if (hist.length !== 56) {
        throw `Got length ${hist.length} expected 56.......chromiumHistory ❌`;
    }

    if (hist[ 23 ]?.url !== "https://www.washingtonpost.com/latest-headlines/") {
        throw `Got url ${hist[ 23 ]?.url} expected "https://www.washingtonpost.com/latest-headlines/".......chromiumHistory ❌`;
    }

    console.info(`  Function chromiumHistory ✅`);

    query = `SELECT 
                      downloads.id AS downloads_id, 
                      guid, 
                      current_path, 
                      target_path, 
                      start_time, 
                      received_bytes, 
                      total_bytes, 
                      state, 
                      danger_type, 
                      interrupt_reason, 
                      hash, 
                      end_time, 
                      opened, 
                      last_access_time, 
                      transient, 
                      referrer, 
                      site_url, 
                      tab_url, 
                      tab_referrer_url, 
                      http_method, 
                      by_ext_id, 
                      by_ext_name, 
                      etag, 
                      last_modified, 
                      mime_type, 
                      original_mime_type, 
                      downloads_url_chains.id AS downloads_url_chain_id, 
                      chain_index, 
                      url 
                    FROM 
                      downloads 
                      JOIN downloads_url_chains ON downloads_url_chains.id = downloads.id LIMIT 20 OFFSET 0`;
    const downs = chromiumDownloads([ path ], PlatformType.Darwin, query);
    if (downs.length !== 6) {
        throw `Got length ${downs.length} expected 6.......chromiumDownloads ❌`;
    }

    if (downs[ 4 ]?.url !== "https://github.com/Velocidex/velociraptor/releases/download/v0.75/velociraptor-v0.75.1-windows-amd64.exe") {
        throw `Got url ${downs[ 4 ]?.url} expected "https://github.com/Velocidex/velociraptor/releases/download/v0.75/velociraptor-v0.75.1-windows-amd64.exe".......chromiumDownloads ❌`;
    }

    console.info(`  Function chromiumDownloads ✅`);

    query = `SELECT * FROM cookies`;
    const cook = chromiumCookies([ path ], PlatformType.Darwin, query);
    if (cook.length !== 251) {
        throw `Got length ${cook.length} expected 251.......chromiumCookies ❌`;
    }

    if (cook[ 4 ]?.message !== "Cookie name: __rubyUX | value: ") {
        throw `Got url ${cook[ 4 ]?.message} expected "Cookie name: __rubyUX | value: ".......chromiumCookies ❌`;
    }

    console.info(`  Function chromiumCookies ✅`);

    query = `SSELECT name, value, date_created, date_last_used, count, value_lower from autofill`;
    const fill = chromiumAutofill([ path ], PlatformType.Darwin, query);
    if (fill.length !== 0) {
        throw `Got length ${fill.length} expected 0.......chromiumAutofill ❌`;
    }

    console.info(`  Function chromiumAutofill ✅`);

    query = `SELECT * FROM logins`;
    const log = chromiumLogins([ path ], PlatformType.Darwin, query);
    if (log.length !== 0) {
        throw `Got length ${log.length} expected 0.......chromiumLogins ❌`;
    }

    console.info(`  Function chromiumLogins ✅`);

    query = `SELECT * FROM bounces`;
    const dip = chromiumDips([ path ], PlatformType.Darwin, query);
    if (dip.length !== 33) {
        throw `Got length ${dip.length} expected 33.......chromiumDips ❌`;
    }

    console.info(`  Function chromiumDips ✅`);

    query = `SELECT url, last_updated FROM favicons JOIN favicon_bitmaps ON favicons.id = favicon_bitmaps.id`;
    const favi = chromiumFavicons([ path ], PlatformType.Darwin, query);
    if (favi.length !== 60) {
        throw `Got length ${favi.length} expected 60.......chromiumFavicons ❌`;
    }
    if (favi[ 0 ]?.message !== "Favicon for chrome-extension://lmijmgnfconjockjeepmlmkkibfgjmla/pages/shared/resources/images/icons/extension/favicon.ico") {
        throw `Got url ${favi[ 0 ]?.message} expected wanted "Favicon for chrome-extension://lmijmgnfconjockjeepmlmkkibfgjmla/pages/shared/resources/images/icons/extension/favicon.ico".......chromiumFavicons ❌`;
    }

    console.info(`  Function chromiumFavicons ✅`);

    query = `SELECT id,text,fill_into_edit,url,contents,description,type,keyword,last_access_time FROM omni_box_shortcuts`;
    const short = chromiumShortcuts([ path ], PlatformType.Darwin, query);
    if (short.length !== 98) {
        throw `Got length ${short.length} expected 60.......chromiumShortcuts ❌`;
    }
    if (short[ 17 ]?.message !== "Shortcut for https://www.bing.com/search?q=sharphound+github&FORM=ANAB01&PC=U531") {
        throw `Got url ${short[ 17 ]?.message} expected wanted "Shortcut for https://www.bing.com/search?q=sharphound+github&FORM=ANAB01&PC=U531".......chromiumShortcuts ❌`;
    }

    console.info(`  Function chromiumShortcuts ✅`);
    */
}