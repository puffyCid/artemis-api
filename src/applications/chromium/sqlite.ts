import { ChromiumProfiles, ChromiumHistory, ChromiumDownloads, ChromiumCookies, ChromiumAutofill, ChromiumLogins, ChromiumDips, ChromiumCookieType, BrowserType, ChromiumFavicons, ChromiumShortcuts, ShortcutType } from "../../../types/applications/chromium";
import { AccessorProtocol, FileEntry } from "../../../types/filesystem/accessor";
import { FileError } from "../../filesystem/errors";
import { glob } from "../../filesystem/files";
import { isFileEntry } from "../../filesystem/tree";
import { PlatformType } from "../../system/systeminfo";
import { unixEpochToISO, webkitToIso } from "../../time/conversion";
import { Unfold } from "../../unfold/client";
import { UnfoldError } from "../../unfold/error";
import { ApplicationError } from "../errors";
import { querySqlite, Sqlite } from "../sqlite";

/**
 * Get Chromium history for users
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param unfold Enable unfold parsing
 * @param query SQL query to run
 * @returns Array of `ChromiumHistory`
 */
export function chromiumHistory(paths: ChromiumProfiles[], platform: PlatformType, unfold: boolean, query: string): ChromiumHistory[] {
    const hits: ChromiumHistory[] = [];
    for (const path of paths) {
        let full_path = `${path.full_path}/*/History`;


        if (platform === PlatformType.Windows) {
            full_path = `${path.full_path}\\*\\History`;
        }
        const glob_paths = glob(full_path);
        if (glob_paths instanceof FileError) {
            console.warn(`Failed to glob ${full_path}: ${glob_paths}`);
            continue;
        }

        for (const entry_path of glob_paths) {
            const results = querySqlite(entry_path.full_path, query);
            if (results instanceof ApplicationError) {
                console.warn(`Failed to query ${entry_path.full_path}: ${results}`);
                continue;
            }
            let client: Unfold | undefined = undefined;
            if (unfold) {
                client = new Unfold();
            }

            // Loop through history rows
            for (const entry of results) {
                const webkit = webkitToIso(BigInt(entry[ "last_visit_time" ] as number));
                const history_row: ChromiumHistory = {
                    id: entry[ "id" ] as number ?? 0,
                    url: entry[ "url" ] as string ?? "",
                    title: entry[ "title" ] as string ?? "",
                    visit_count: entry[ "visit_count" ] as number ?? 0,
                    typed_count: entry[ "typed_count" ] as number ?? 0,
                    last_visit_time: webkit,
                    hidden: entry[ "hidden" ] as number ?? 0,
                    visits_id: entry[ "visits_id" ] as number ?? 0,
                    from_visit: entry[ "from_visit" ] as number ?? 0,
                    transition: entry[ "transition" ] as number ?? 0,
                    segment_id: entry[ "segment_id" ] as number ?? 0,
                    visit_duration: entry[ "visit_duration" ] as number ?? 0,
                    opener_visit: entry[ "opener_visit" ] as number ?? 0,
                    unfold: undefined,
                    evidence: entry_path.full_path,
                    version: path.version,
                    message: entry[ "url" ] as string ?? "",
                    datetime: webkit,
                    timestamp_desc: "URL Visited",
                    artifact: "URL History",
                    data_type: `applications:${path.browser.toLowerCase()}:history:entry`,
                    browser: path.browser,
                };

                if (unfold && typeof client !== 'undefined') {
                    const result = client.parseUrl(history_row.url);
                    if (!(result instanceof UnfoldError)) {
                        history_row.unfold = result;
                    }
                }

                hits.push(history_row);
            }
        }


    }

    return hits;
}

/**
 * Get Chromium downloads for users
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param query SQL query to run
 * @param browser Chromium based browser type
 * @returns Array of `ChromiumDownloads`
 */
export function chromiumDownloads(paths: ChromiumProfiles[], platform: PlatformType, query: string): ChromiumDownloads[] {
    const hits: ChromiumDownloads[] = [];
    for (const path of paths) {
        let full_path = `${path.full_path}/*/History`;


        if (platform === PlatformType.Windows) {
            full_path = `${path.full_path}\\*\\History`;
        }
        const glob_paths = glob(full_path);
        if (glob_paths instanceof FileError) {
            console.warn(`Failed to glob ${full_path}: ${glob_paths}`);
            continue;
        }
        for (const entry_path of glob_paths) {
            const results = querySqlite(entry_path.full_path, query);
            if (results instanceof ApplicationError) {
                console.warn(`Failed to query ${entry_path.full_path}: ${results}`);
                continue;
            }
            // Loop through downloads rows
            for (const entry of results) {
                const start = webkitToIso(BigInt(entry[ "start_time" ] as number));
                const end = webkitToIso(BigInt(entry[ "end_time" ] as number));
                const access = webkitToIso(BigInt(entry[ "last_access_time" ] as number));
                const download_row: ChromiumDownloads = {
                    id: entry[ "id" ] as number ?? 0,
                    guid: entry[ "guid" ] as string ?? "",
                    current_path: entry[ "current_path" ] as string ?? "",
                    target_path: entry[ "target_path" ] as string ?? "",
                    start_time: start,
                    received_bytes: entry[ "received_bytes" ] as number ?? 0,
                    total_bytes: entry[ "total_bytes" ] as number ?? 0,
                    state: entry[ "state" ] as number ?? 0,
                    danger_type: entry[ "danger_type" ] as number ?? 0,
                    interrupt_reason: entry[ "interrupt_reason" ] as number ?? 0,
                    hash: entry[ "hash" ] as number[] ?? [],
                    end_time: end,
                    opened: entry[ "opened" ] as number ?? 0,
                    last_access_time: access,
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
                    evidence: entry_path.full_path,
                    version: path.version,
                    message: `${entry[ "url" ] as string ?? ""} | ${entry[ "target_path" ] as string ?? ""}`,
                    datetime: start,
                    timestamp_desc: "File Download Start",
                    artifact: "File Download",
                    data_type: `applications:${path.browser.toLowerCase()}:downloads:entry`,
                    browser: path.browser,
                };
                hits.push(download_row);
            }
        }
    }

    return hits;
}

/**
 * Get Chromium downloads for users
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param query SQL query to run
 * @returns Array of `ChromiumCookies`
 */
export function chromiumCookies(paths: ChromiumProfiles[], platform: PlatformType, query: string): ChromiumCookies[] {
    const hits: ChromiumCookies[] = [];
    for (const path of paths) {
        let full_paths = [ `${path.full_path}/*/Cookies`, `${path.full_path}/*/Network/Cookies` ];

        if (platform === PlatformType.Windows) {
            full_paths = [ `${path.full_path}\\*\\Network\\Cookies`, `${path.full_path}\\*\\Cookies` ];
        }


        for (const full_path of full_paths) {
            const glob_paths = glob(full_path);
            if (glob_paths instanceof FileError) {
                console.warn(`Failed to glob ${full_path}: ${glob_paths}`);
                continue;
            }
            for (const entry_path of glob_paths) {
                const results = querySqlite(entry_path.full_path, query);
                if (results instanceof ApplicationError) {
                    console.warn(`Failed to query ${entry_path.full_path}: ${results}`);
                    continue;
                }
                // Loop through cookies rows
                for (const entry of results) {
                    const cookie_entry: ChromiumCookies = {
                        creation: webkitToIso(BigInt(entry[ "creation_utc" ] as number)),
                        host_key: entry[ "host_key" ] as string,
                        top_frame_site_key: entry[ "top_frame_site_key" ] as string | undefined ?? "",
                        name: entry[ "name" ] as string | undefined ?? "",
                        value: entry[ "value" ] as string | undefined ?? "",
                        encrypted_value: entry[ "encrypted_value" ] as string,
                        path: entry[ "path" ] as string | undefined ?? "",
                        expires: webkitToIso(BigInt(entry[ "expires_utc" ] as number)),
                        is_secure: !!(entry[ "is_secure" ] as number),
                        is_httponly: !!(entry[ "is_httponly" ] as number),
                        last_access: webkitToIso(BigInt(entry[ "last_access_utc" ] as number)),
                        has_expires: !!(entry[ "has_expires" ] as number),
                        is_persistent: !!(entry[ "is_persistent" ] as number),
                        priority: entry[ "priority" ] as number,
                        samesite: entry[ "samesite" ] as number,
                        source_scheme: entry[ "source_scheme" ] as number,
                        source_port: entry[ "source_port" ] as number,
                        is_same_party: entry[ "is_same_party" ] as number | undefined ?? 0,
                        last_update: webkitToIso(BigInt(entry[ "last_update_utc" ] as number)),
                        evidence: entry_path.full_path,
                        version: path.version,
                        message: `Cookie name: ${entry[ "name" ] as string} | value: ${entry[ "value" ] as string | undefined ?? ""}`,
                        datetime: webkitToIso(BigInt(entry[ "expires_utc" ] as number)),
                        timestamp_desc: "Cookie Expires",
                        artifact: "Website Cookie",
                        data_type: `applications:${path.browser.toLowerCase()}:cookies:entry`,
                        browser: path.browser,
                    };
                    hits.push(cookie_entry);
                }
            }

        }
    }
    return hits;
}

/**
 * Get Favicons for websites
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param query SQL query to run
 * @returns Array of `ChromiumFavicons`
 */
export function chromiumFavicons(paths: ChromiumProfiles[], platform: PlatformType, query: string): ChromiumFavicons[] {
    const hits: ChromiumFavicons[] = [];
    for (const path of paths) {
        let full_path = `${path.full_path}/*/Favicons`;


        if (platform === PlatformType.Windows) {
            full_path = `${path.full_path}\\*\\Favicons`;
        }
        const glob_paths = glob(full_path);
        if (glob_paths instanceof FileError) {
            console.warn(`Failed to glob ${full_path}: ${glob_paths}`);
            continue;
        }
        for (const entry_path of glob_paths) {
            const results = querySqlite(entry_path.full_path, query);
            if (results instanceof ApplicationError) {
                console.warn(`Failed to query ${entry_path.full_path}: ${results}`);
                continue;
            }
            // Loop through favicon rows
            for (const entry of results) {
                const last_update = webkitToIso(BigInt(entry[ "last_updated" ] as number));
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
                    evidence: entry_path.full_path,
                    version: path.version,
                    page_url,
                    message: `Favicon for ${message}`,
                    datetime: last_update,
                    data_type: `applications:${path.browser.toLowerCase()}:favicons:entry`,
                    browser: path.browser,
                    last_update: last_update,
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
 * Get Shortcuts for websites
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param query SQL query to run
 * @returns Array of `ChromiumShortcuts`
 */
export function chromiumShortcuts(paths: ChromiumProfiles[], platform: PlatformType, query: string): ChromiumShortcuts[] {
    const hits: ChromiumShortcuts[] = [];
    for (const path of paths) {
        let full_path = `${path.full_path}/*/Shortcuts`;


        if (platform === PlatformType.Windows) {
            full_path = `${path.full_path}\\*\\Shortcuts`;
        }
        const glob_paths = glob(full_path);
        if (glob_paths instanceof FileError) {
            console.warn(`Failed to glob ${full_path}: ${glob_paths}`);
            continue;
        }
        for (const entry_path of glob_paths) {
            const results = querySqlite(entry_path.full_path, query);
            if (results instanceof ApplicationError) {
                console.warn(`Failed to query ${entry_path.full_path}: ${results}`);
                continue;
            }
            // Loop through favicon rows
            for (const entry of results) {
                const last_update = webkitToIso(BigInt(entry[ "last_access_time" ] as number));
                let short_type = -1;
                if (typeof entry[ "type" ] === 'number') {
                    short_type = entry[ "type" ];
                }
                let url = "Shortcut URL Null";
                if (typeof entry[ "url" ] === 'string') {
                    url = entry[ "url" ];
                }
                const download_row: ChromiumShortcuts = {
                    evidence: entry_path.full_path,
                    version: path.version,
                    message: `Shortcut for ${url}`,
                    datetime: last_update,
                    data_type: `applications:${path.browser.toLowerCase()}:shortcuts:entry`,
                    browser: path.browser,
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
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param query SQL query to run
 * @returns Array of `ChromiumAutofill`
 */
export function chromiumAutofill(paths: ChromiumProfiles[], platform: PlatformType, query: string): ChromiumAutofill[] {
    const hits: ChromiumAutofill[] = [];
    for (const path of paths) {
        let full_path = `${path.full_path}/*/Web Data`;

        if (platform === PlatformType.Windows) {
            full_path = `${path.full_path}\\*\\Web Data`;
        }

        const glob_paths = glob(full_path);
        if (glob_paths instanceof FileError) {
            console.warn(`Failed to glob ${full_path}: ${glob_paths}`);
            continue;
        }

        for (const entry_path of glob_paths) {
            const results = querySqlite(entry_path.full_path, query);
            if (results instanceof ApplicationError) {
                console.warn(`Failed to query ${entry_path.full_path}: ${results}`);
                continue;
            }

            for (const entry of results) {
                const fill_entry: ChromiumAutofill = {
                    evidence: entry_path.full_path,
                    date_created: unixEpochToISO(entry[ "date_created" ] as number),
                    date_last_used: unixEpochToISO(entry[ "date_last_used" ] as number),
                    count: entry[ "count" ] as number,
                    name: entry[ "name" ] as string ?? "",
                    value: entry[ "value" ] as string ?? "",
                    value_lower: entry[ "value_lower" ] as string ?? "",
                    version: path.version,
                    message: `Autofill name: ${entry[ "name" ] as string ?? ""} | value: ${entry[ "value" ] as string ?? ""}`,
                    datetime: unixEpochToISO(entry[ "date_created" ] as number),
                    timestamp_desc: "Autofill Created",
                    artifact: "Website Autofill",
                    data_type: `applications:${path.browser.toLowerCase()}:autofill:entry`,
                    browser: path.browser,
                };
                hits.push(fill_entry);
            }
        }
    }
    return hits;
}

/**
 * Function to extract Autofill information from database
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param query SQL query to run
 * @returns Array of `ChromiumLogins`
 */
export function chromiumLogins(paths: ChromiumProfiles[], platform: PlatformType, query: string): ChromiumLogins[] {
    const hits: ChromiumLogins[] = [];

    for (const path of paths) {
        let full_path = `${path.full_path}/*/Login Data`;

        if (platform === PlatformType.Windows) {
            full_path = `${path.full_path}\\*\\Login Data`;
        }
        const glob_paths = glob(full_path);
        if (glob_paths instanceof FileError) {
            console.warn(`Failed to glob ${full_path}: ${glob_paths}`);
            continue;
        }

        for (const entry_path of glob_paths) {
            const data = querySqlite(entry_path.full_path, query);
            if (data instanceof ApplicationError) {
                console.warn(`Failed to query ${entry_path.full_path}: ${data}`);
                continue;
            }
            // Loop through logins rows
            for (const entry of data) {
                const login_entry: ChromiumLogins = {
                    origin_url: entry[ "origin_url" ] as string,
                    signon_realm: entry[ "signon_realm" ] as string,
                    date_created: webkitToIso(entry[ "date_created" ] as bigint),
                    blacklisted_by_user: entry[ "blacklisted_by_user" ] as number,
                    scheme: entry[ "scheme" ] as number,
                    id: entry[ "id" ] as number,
                    date_last_used: webkitToIso(entry[ "date_last_used" ] as bigint),
                    date_password_modified: webkitToIso(entry[ "date_password_modified" ] as bigint),
                    sharing_notification_display: entry[ "sharing_notification_display" ] as number,
                    evidence: entry_path.full_path,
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
                    date_received: webkitToIso(
                        typeof entry[ "date_received" ] === "undefined" || entry[ "date_received" ] === null
                            ? 0n
                            : entry[ "date_received" ] as bigint
                    ),
                    sender_email: entry[ "sender_email" ] as string | undefined,
                    sender_name: entry[ "sender_name" ] as string | undefined,
                    skip_zero_click: entry[ "skip_zero_click" ] as number | undefined,
                    submit_element: entry[ "submit_element" ] as string | undefined,
                    display_name: entry[ "display_name" ] as string | undefined,
                    form_data: entry[ "form_data" ] as string | undefined,
                    moving_blocked_for: entry[ "moving_blocked_for" ] as string | undefined,
                    keychain_identifier: entry[ "keychain_identifier" ] as string | undefined,
                    version: path.version,
                    message: entry[ "origin_url" ] as string,
                    datetime: webkitToIso(entry[ "date_last_used" ] as bigint),
                    timestamp_desc: "Last Login",
                    artifact: "Website Login",
                    data_type: `applications:${path.browser.toLowerCase()}:login:entry`,
                    browser: path.browser,
                };
                hits.push(login_entry);
            }
        }
    }
    return hits;
}

/**
 * Function to extract Detect Incidental Party State (DIPS) information from database
 * @param paths Array of `ChromiumProfiles`
 * @param platform OS `PlatformType`
 * @param query SQL query to run
 * @returns Array of `ChromiumDips`
 */
export function chromiumDips(sql: string, protocol: AccessorProtocol, profiles: ChromiumProfiles[]): ChromiumDips[] {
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

            const data = query(profile, entry, sql, protocol);
            if (data instanceof ApplicationError) {
                continue;
            }

            // Loop through logins rows
            for (const entry of data.rows) {
                const dips_entry: ChromiumDips = {
                    site: entry[ "site" ] as string,
                    evidence: data.evidence,
                    first_bounce: webkitToIso(
                        typeof entry[ "first_bounce_time" ] === "undefined" ||
                            entry[ "first_bounce_time" ] === null
                            ? 0n
                            : entry[ "first_bounce_time" ] as bigint
                    ),
                    last_bounce: webkitToIso(
                        typeof entry[ "last_bounce_time" ] === "undefined" ||
                            entry[ "last_bounce_time" ] === null
                            ? 0n
                            : entry[ "last_bounce_time" ] as bigint
                    ),
                    first_site_storage: webkitToIso(
                        typeof entry[ "first_site_storage_time" ] === "undefined" ||
                            entry[ "first_site_storage_time" ] === null
                            ? 0n
                            : entry[ "first_site_storage_time" ] as bigint

                    ),
                    first_stateful_bounce: webkitToIso(
                        typeof entry[ "first_stateful_bounce_time" ] === "undefined" ||
                            entry[ "first_stateful_bounce_time" ] === null
                            ? 0n
                            : entry[ "first_stateful_bounce_time" ] as bigint
                    ),
                    first_user_interaction: webkitToIso(
                        typeof entry[ "first_user_interaction_time" ] === "undefined" ||
                            entry[ "first_user_interaction_time" ] === null
                            ? 0n
                            : entry[ "first_user_interaction_time" ] as bigint
                    ),
                    first_web_authn_assertion: webkitToIso(
                        entry[ "first_web_authn_assertion_time" ] === null ? 0n : entry[ "first_web_authn_assertion_time" ] as bigint),
                    last_site_storage: webkitToIso(
                        typeof entry[ "last_site_storage_time" ] === "undefined" ||
                            entry[ "last_site_storage_time" ] === null
                            ? 0n
                            : entry[ "last_site_storage_time" ] as bigint
                    ),
                    last_stateful_bounce: webkitToIso(
                        typeof entry[ "last_stateful_bounce_time" ] === "undefined" ||
                            entry[ "last_stateful_bounce_time" ] === null
                            ? 0n
                            : entry[ "last_stateful_bounce_time" ] as bigint),
                    last_user_interaction: webkitToIso(
                        typeof entry[ "last_user_interaction_time" ] === "undefined" ||
                            entry[ "last_user_interaction_time" ] === null
                            ? 0n
                            : entry[ "last_user_interaction_time" ] as bigint),
                    last_web_authn_assertion: webkitToIso(
                        entry[ "last_web_authn_assertion_time" ] === null ? 0n : entry[ "last_web_authn_assertion_time" ] as bigint),
                    version: profile.version,
                    message: entry[ "site" ] as string,
                    datetime: webkitToIso(
                        typeof entry[ "first_site_storage_time" ] === "undefined" ||
                            entry[ "first_site_storage_time" ] === null
                            ? 0n
                            : entry[ "first_site_storage_time" ] as bigint),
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

function query(profile: ChromiumProfiles, file: FileEntry, sql: string, protocol: AccessorProtocol): { evidence: string; rows: Record<string, unknown>[]; } | ApplicationError {
    const evidence = file.meta.display_path;

    if (protocol === AccessorProtocol.Host) {
        const rows = querySqlite(file.meta.full_path, sql);
        return rows instanceof ApplicationError ? rows : { evidence, rows };
    }

    let db = profile.database.get(file.meta.filename);
    if (db === undefined) {
        const opened = Sqlite.fromHandle(file.handle);
        if (opened instanceof ApplicationError) {
            console.warn(`Could not open ${name} from ${evidence}: ${opened}`);
        }

        db = opened instanceof ApplicationError ? null : opened;
        profile.database.set(file.meta.filename, db);
    }

    if (db === null) {
        return new ApplicationError(`SQLITE`, `could not open ${evidence}. Database is null for ${name}`);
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
}