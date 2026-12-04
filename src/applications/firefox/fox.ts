import { testExpectEq } from "../../../tests/error";
import { FirefoxAddons, FirefoxBookmark, FirefoxCookies, FirefoxDownloads, FirefoxFavicons, FirefoxFormHistory, FirefoxHistory, FirefoxPermissions, FirefoxProfiles, FirefoxSession, FirefoxStorage, PermissionExpire } from "../../../types/applications/firefox";
import { AccessorProtocol, EntryKind, SourceHandle } from "../../../types/filesystem/accessor";
import { getSystemDrive } from "../../environment/env";
import { Accessor } from "../../filesystem/accessor";
import { FileError } from "../../filesystem/errors";
import { readTextFile } from "../../filesystem/files";
import { DirectoryTree, isFileEntry } from "../../filesystem/tree";
import { SystemError } from "../../system/error";
import { Output, OutputManager } from "../../system/output";
import { detectPlatform, PlatformType } from "../../system/systeminfo";
import { firefoxAddons, firefoxBookmark, firefoxSessions } from "./json";
import { firefoxCookies, firefoxDownloads, firefoxFavicons, firefoxFormhistory, firefoxHistory, firefoxPermissions, firefoxStorage } from "./sqlite";

const FIREFOX_PATHS: Record<PlatformType.Darwin | PlatformType.Windows | PlatformType.Linux, { path: string[]; }> = {
    [ PlatformType.Darwin ]: {
        path: [ "Users/*/Library/Application Support/Firefox/Profiles/*" ],
    },
    [ PlatformType.Windows ]: {
        path: [ "Users/*/AppData/Roaming/Mozilla/Firefox/Profiles/*" ]
    },
    [ PlatformType.Linux ]: {
        path: [ "home/*/.mozilla/firefox/*/",
            "home/*/.config/mozilla/firefox/*/",
            "home/*/snap/firefox/common/.mozilla/firefox/*/",
            "home/*/snap/firefox/common/.config/mozilla/firefox/*/"
        ]
    }
};
/**
 * Class to extract Firefox information
 */
export class FireFox {
    private profiles: FirefoxProfiles[] = [];
    private protocol: AccessorProtocol = AccessorProtocol.Host;
    private accessor = new Accessor();
    private source: SourceHandle | FileError;
    private unfold: boolean;

    /**
     * Construct a `FireFox` object that can be used to parse browser data
     * @param [unfold=false] Enable Unfold URL parsing
     * @param [protocol=AccessorProtocol.Host]  `AccessorProtocol` instance to use. Default is `AccessorProtocol.Host`
     * @param [source_path="host:"] Path to source of the `FireFox` data. Default is `host:` which represents a live system
     * @param alt_path Optional alternative base directory to the `FireFox` data
     * @returns `FireFox` instance class
     */
    constructor (unfold = false, protocol = AccessorProtocol.Host, source_path = "host:", alt_path?: string) {
        this.unfold = unfold;
        this.protocol = protocol;
        const patterns = alt_path !== undefined ? [ alt_path ] : this.profilePath();

        this.source = this.accessor.openSource(source_path, this.protocol);
        if (this.source instanceof FileError) {
            return;
        }

        for (const pattern of patterns) {
            const matches = this.accessor.sourceGlobfs(this.source, pattern);
            if (matches instanceof FileError) {
                continue;
            }

            for (const entry of matches) {
                // We want the base directory for FireFox artifacts
                if (entry.meta.kind !== EntryKind.Directory) {
                    continue;
                }

                const tree = DirectoryTree.fromEntry(this.accessor, this.source, entry);
                if (tree instanceof FileError) {
                    continue;
                }

                const profile: FirefoxProfiles = {
                    tree,
                    database: new Map(),
                    version: this.version(tree),
                };

                this.profiles.push(profile);
            }
        }
    }

    /**
     * Extract FireFox history
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxHistory` 
     */
    public history(offset = 0, limit = 100): FirefoxHistory[] {
        return firefoxHistory(this.unfold, this.protocol, this.profiles, offset, limit);
    }

    /**
     * Extract FireFox cookies
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxCookies` 
     */
    public cookies(offset = 0, limit = 100): FirefoxCookies[] {
        return firefoxCookies(this.protocol, this.profiles, offset, limit);
    }

    /**
     * Extract FireFox downloads
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxDownloads` 
     */
    public downloads(offset = 0, limit = 100): FirefoxDownloads[] {
        return firefoxDownloads(this.protocol, this.profiles, offset, limit);
    }

    /**
     * Extract FireFox addons
     * @returns Array of `JSON` objects 
     */
    public addons(): FirefoxAddons[] {
        return firefoxAddons(this.profiles);
    }

    /**
     * Function to extract entries from `storage.sqlite`
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxStorage` 
     */
    public storage(offset = 0, limit = 100): FirefoxStorage[] {
        return firefoxStorage(this.protocol, this.profiles, offset, limit);
    }

    /**
     * Function to extract bookmarks
     * @returns Array of `FirefoxBookmark` 
     */
    public bookmarks(): FirefoxBookmark[] {
        if (this.source instanceof FileError) {
            return [];
        }

        return firefoxBookmark(this.profiles, this.accessor, this.source);
    }

    /**
     * Function to extract sessions
     * @returns Array of `FirefoxSession` 
     */
    public sessions(): FirefoxSession[] {
        if (this.source instanceof FileError) {
            return [];
        }

        return firefoxSessions(this.profiles, this.accessor, this.source);
    }

    /**
     * Function to extract favicon entries
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxFavicons`
     */
    public favicons(offset = 0, limit = 100): FirefoxFavicons[] {
        return firefoxFavicons(this.protocol, this.profiles, offset, limit);
    }

    /**
     * Function to extract form history entries
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxFormHistory`
     */
    public formHistory(offset = 0, limit = 100): FirefoxFormHistory[] {
        return firefoxFormhistory(this.protocol, this.profiles, offset, limit);
    }

    /**
     * Function to extract permissions entries
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxPermissions`
     */
    public permissions(offset = 0, limit = 100): FirefoxPermissions[] {
        return firefoxPermissions(this.protocol, this.profiles, offset, limit);
    }

    /**
    * Function to timeline all Firefox artifacts. Similar to [Hindsight](https://github.com/obsidianforensics/hindsight)
    * @param format `Output` structure object. Format type should be either `JSON` or `JSONL`. `JSONL` is recommended
    */
    public retrospect(format: Output): void {
        let offset = 0;
        const limit = 100;
        const manager = new OutputManager(format);

        while (true) {
            const entries = this.history(offset, limit);
            if (entries.length === 0) {
                break;
            }
            if (!this.unfold) {
                entries.forEach(x => delete x[ "unfold" ]);
            }
            const status = manager.write_artifact(entries, `retrospect_firefox_history`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline firefox history: ${status}`);
            }
            offset += limit;
        }

        offset = 0;

        while (true) {
            const entries = this.cookies(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_firefox_cookies`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline firefox cookies: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.favicons(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_firefox_favicons`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline firefox favicons: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.storage(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_firefox_storage`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline firefox storage: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.formHistory(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_firefox_formhistory`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline firefox form history: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.permissions(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_firefox_permissions`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline firefox permissions: ${status}`);
            }
            offset += limit;
        }

        const ext = this.addons();
        let status = manager.write_artifact(ext, `retrospect_firefox_extensions`);
        if (status instanceof SystemError) {
            console.error(`Failed timeline firefox extensions: ${status}`);
        }

        const books = this.bookmarks();
        status = manager.write_artifact(books, `retrospect_firefox_bookmarks`);
        if (status instanceof SystemError) {
            console.error(`Failed timeline firefox bookmarks: ${status}`);
        }

        const sess = this.sessions();
        status = manager.write_artifact(sess, `retrospect_firefox_sessions`);

        if (status instanceof SystemError) {
            console.error(`Failed timeline firefox sessions: ${status}`);
        }

        status = manager.finalize();
        if (status instanceof SystemError) {
            console.error(`Failed to finalize output for firefox: ${status}`);
        }
    }

    /**
     * Identify FireFox data paths
     * @returns Array of paths associated with FireFox paths
     */
    private profilePath(): string[] {
        // Try all known default Firefox paths if we are not running on a live system
        if (this.protocol !== AccessorProtocol.Host) {
            return [ ...FIREFOX_PATHS[ 0 ].path, ...FIREFOX_PATHS[ 1 ].path, ...FIREFOX_PATHS[ 2 ].path ];
        }

        const platform = detectPlatform();
        if (platform === PlatformType.Windows) {
            const drive = getSystemDrive();
            return FIREFOX_PATHS[ 1 ].path.map((path) => `${drive}\\${path.replaceAll("/", "\\")}`);
        }
        if (platform === PlatformType.Darwin) {
            return FIREFOX_PATHS[ 0 ].path.map((path) => `/${path}`);
        }

        if (platform === PlatformType.Linux) {
            return FIREFOX_PATHS[ 2 ].path.map((path) => `/${path}`);
        }

        console.warn(`Unsupported FireFox platform`);
        return [];
    }

    /**
     * Function to determine FireFox version
     * @param platform OS `PlatformType`
     * @param path Path to base FireFox user profile
     * @returns Version number or `ApplicationError`
     */
    private version(tree: DirectoryTree): string {
        const file = tree.file("prefs.js");
        if (file instanceof FileError || !isFileEntry(file)) {
            return "Unknown version";
        }

        const text_data = readTextFile(file.handle);
        if (text_data instanceof FileError) {
            return "Unknown version";
        }

        const version_regex = /user_pref\("extensions.lastAppVersion".*/;
        const match = text_data.match(version_regex);
        if (match === null) {
            return "Unknown version";
        }
        const version_line = match?.at(0);
        if (version_line === undefined) {
            return "Unknown version";
        }

        const version_string = version_line.split(",").at(1);
        if (version_string === undefined) {
            return "Unknown version";
        }

        const version_value = version_string.replace(" ", "").replaceAll('"', "").replace(")", "").replace(";", "");
        return version_value;
    }
}

/**
 * Function to test the Firefox parsing  
 * This function should not be called unless you are developing the artemis-api  
 * Or want to validate the Firefox parsing
 */
export function testFirefox(): void {
    let data = "../../test_data/firefox/v148.0.2";
    let client = new FireFox(false, AccessorProtocol.Host, "host:", data);

    const addons = client.addons();
    testExpectEq(addons.length, 13, "addons count");
    testExpectEq(addons[ 0 ]?.name, "Data Leak Blocker", "addons name");

    const bookmarks = client.bookmarks();
    testExpectEq(bookmarks.length, 7, "bookmarks count");
    testExpectEq(bookmarks.some((b) => b.uri === "https://support.mozilla.org/products/firefox"), true, "bookmarks uri");

    const sessions = client.sessions();
    testExpectEq(sessions.length, 133, "sessions count (backups 86 + sessionstore.jsonlz4 47)");
    testExpectEq(sessions.some((s) => s.url === "about:home"), true, "sessions url");
    testExpectEq(sessions.some((s) => s.evidence.endsWith("sessionstore.jsonlz4")), true, "sessions root file");
    console.info("  Function JSON artifacts ✅");

    const history = client.history(0, 100);
    testExpectEq(history.length, 47, "history count");
    testExpectEq(history.filter((h) => h.datetime === "1970-01-01T00:00:00.000Z").length, 5, "history never-visited rows");

    const visited = history.find((h) => h.url === "https://addons.mozilla.org/en-US/firefox/search/?q=ublock");
    testExpectEq(visited?.title, "Search results for \"ublock\" – Add-ons for Firefox (en-US)", "history title");
    testExpectEq(visited?.visit_count, 1, "history visit_count");
    testExpectEq(visited?.datetime, "2026-03-17T02:05:44.755Z", "history datetime");

    testExpectEq(visited?.version, "Unknown version", "history version (no prefs.js)");
    testExpectEq(visited?.evidence.startsWith("host:"), true, "history evidence");
    testExpectEq(visited?.evidence.endsWith("places.sqlite"), true, "history evidence file");

    const cookies = client.cookies(0, 100);
    testExpectEq(cookies.length, 42, "cookies count");
    const ga = cookies.find((c) => c.name === "_ga" && c.host === ".mozilla.org");
    testExpectEq(ga?.path, "/", "cookie path");
    testExpectEq(ga?.datetime, "2027-04-21T02:05:36.654Z", "cookie expiry");
    testExpectEq(ga?.creation_time, "2026-03-17T02:05:36.538Z", "cookie creation");

    const favicons = client.favicons(0, 100);
    testExpectEq(favicons.length, 27, "favicons count");
    testExpectEq(favicons[ 0 ]?.icon_url, "fake-favicon-uri:https://support.mozilla.org/products/firefox", "favicon url");
    testExpectEq(favicons[ 0 ]?.datetime, "2026-03-24T02:05:09.539Z", "favicon expires");

    const form = client.formHistory(0, 100);
    testExpectEq(form.length, 6, "formhistory count");
    testExpectEq(form[ 0 ]?.search_term, "mock logon web app", "formhistory term");
    testExpectEq(form[ 0 ]?.source, "Google", "formhistory source");
    testExpectEq(form[ 0 ]?.datetime, "2026-03-17T02:06:07.543Z", "formhistory datetime");

    const storage = client.storage(0, 100);
    testExpectEq(storage.length, 10, "storage count");
    const github = storage.find((s) => s.origin === "https://github.com");
    testExpectEq(github?.persisted, 0, "storage github persisted");
    testExpectEq(github?.datetime, "2026-03-17T02:15:22.376Z", "storage github last access");
    const persisted = storage.find((s) => s.origin.endsWith("^userContextId=4294967295"));
    testExpectEq(persisted?.persisted, 1, "storage persisted");
    console.info("  Function SQLite artifacts ✅");


    data = "../../test_data/firefox/v153.7.0";
    client = new FireFox(false, AccessorProtocol.Host, "host:", data);

    const downloads = client.downloads(0, 100);
    testExpectEq(downloads.length, 9, "downloads count");
    testExpectEq(downloads[ 7 ]?.id, 20, "downloads id");
    testExpectEq(downloads[ 7 ]?.destination, "file:///home/centos/Downloads/spice-webdavd-3.0-6.el10.x86_64.rpm", "downloads destination");
    testExpectEq(downloads[ 7 ]?.state, 1, "downloads state");
    testExpectEq(downloads[ 7 ]?.deleted, false, "downloads deleted");
    testExpectEq(downloads[ 7 ]?.size, 29681, "downloads size");
    testExpectEq(downloads[ 7 ]?.end_time, "2026-04-25T17:44:41.932Z", "downloads end_time");
    testExpectEq(downloads[ 7 ]?.date_added, "2026-04-25T17:44:41.393Z", "downloads date_added");
    testExpectEq(downloads[ 7 ]?.datetime, "2026-04-25T17:44:41.393Z", "downloads datetime");
    testExpectEq(downloads[ 7 ]?.last_modified, "2026-04-25T17:44:41.945Z", "downloads last_modified");
    testExpectEq(downloads[ 7 ]?.url, "https://www.rpmfind.net/linux/almalinux/10.1/AppStream/x86_64/os/Packages/spice-webdavd-3.0-6.el10.x86_64.rpm", "downloads url");
    testExpectEq(downloads[ 7 ]?.version, "153.7.0", "downloads version from prefs.js");

    const perms = client.permissions(0, 100);
    testExpectEq(perms.length, 16, "permissions count");
    testExpectEq(perms[ 5 ]?.type, "storageAccessAPI", "permission type");
    testExpectEq(perms[ 5 ]?.url, "https://www.rpmfind.net", "permission origin");
    testExpectEq(perms[ 5 ]?.expire_type, PermissionExpire.Time, "permission expire_type");
    testExpectEq(perms[ 5 ]?.datetime, "2025-11-24T00:44:17.015Z", "permission datetime");
    console.info("  Function downloads and permissions ✅");
}