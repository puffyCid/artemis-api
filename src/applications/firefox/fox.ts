import { FirefoxAddons, FirefoxBookmark, FirefoxCookies, FirefoxDownloads, FirefoxFavicons, FirefoxFormHistory, FirefoxHistory, FirefoxPermissions, FirefoxProfiles, FirefoxSession, FirefoxStorage } from "../../../types/applications/firefox";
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
                return;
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
        const sql = `SELECT 
                        moz_places.id AS moz_places_id, 
                        url, 
                        title, 
                        rev_host, 
                        visit_count, 
                        hidden, 
                        typed, 
                        last_visit_date, 
                        guid, 
                        foreign_count, 
                        url_hash, 
                        description, 
                        preview_image_url, 
                        origin_id, 
                        prefix, 
                        host, 
                        moz_origins.frecency AS frequency 
                    FROM 
                        moz_places 
                    JOIN moz_origins ON moz_places.origin_id = moz_origins.id LIMIT ${limit} OFFSET ${offset}`;
        return firefoxHistory(sql, this.unfold, this.protocol, this.profiles);
    }

    /**
     * Extract FireFox cookies
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxCookies` 
     */
    public cookies(offset = 0, limit = 100): FirefoxCookies[] {
        const sql = `select * from moz_cookies LIMIT ${limit} OFFSET ${offset}`;
        return firefoxCookies(sql, this.protocol, this.profiles);
    }

    /**
     * Extract FireFox downloads
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxDownloads` 
     */
    public downloads(offset = 0, limit = 100): FirefoxDownloads[] {
        const sql = `SELECT 
                        moz_annos.id AS downloads_id, 
                        place_id, 
                        anno_attribute_id, 
                        content, 
                        flags, 
                        expiration, 
                        type, 
                        dateAdded, 
                        lastModified, 
                        moz_places.id AS moz_places_id, 
                        url, 
                        title, 
                        rev_host, 
                        visit_count, 
                        hidden, 
                        typed, 
                        last_visit_date, 
                        guid, 
                        foreign_count, 
                        url_hash, 
                        description, 
                        preview_image_url, 
                        name 
                    FROM 
                        moz_annos 
                    JOIN moz_places ON moz_annos.place_id = moz_places.id 
                    JOIN moz_anno_attributes ON anno_attribute_id = moz_anno_attributes.id LIMIT ${limit} OFFSET ${offset}`;
        return firefoxDownloads(sql, this.protocol, this.profiles);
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
        // Starting in at least version '154.0.1' last_maintenance_date was added
        // Ex: last_maintenance_date: 20539
        // 'accessed' column was removed

        // Starting in at lease version 160 `persisted` may have been removed?
        // const sql = `SELECT repository_id, suffix, group_, origin, client_usages, usage, last_access_time FROM origin LIMIT ${limit} OFFSET ${offset}`;

        const sql = `SELECT repository_id, suffix, group_, origin, client_usages, usage, last_access_time, persisted FROM origin LIMIT ${limit} OFFSET ${offset}`;
        return firefoxStorage(sql, this.protocol, this.profiles);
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
        const sql = `SELECT icon_url, expire_ms FROM moz_icons LIMIT ${limit} OFFSET ${offset}`;
        return firefoxFavicons(sql, this.protocol, this.profiles);
    }

    /**
     * Function to extract form history entries
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxFormHistory`
     */
    public formHistory(offset = 0, limit = 100): FirefoxFormHistory[] {
        const sql = `SELECT 
                        fieldname, 
                        value, 
                        timesUsed, 
                        firstUsed, 
                        lastUsed, 
                        guid, 
                        source 
                    FROM 
                        moz_formhistory 
                    LEFT JOIN moz_history_to_sources ON moz_history_to_sources.history_id = moz_formhistory.id 
                    LEFT JOIN moz_sources ON moz_history_to_sources.source_id = moz_sources.id
                    LIMIT ${limit} OFFSET ${offset}`;
        return firefoxFormhistory(sql, this.protocol, this.profiles);
    }

    /**
     * Function to extract permissions entries
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `FirefoxPermissions`
     */
    public permissions(offset = 0, limit = 100): FirefoxPermissions[] {
        const sql = `SELECT id, origin, type, permission, expireType, expireTime, modificationTime FROM moz_perms LIMIT ${limit} OFFSET ${offset}`;
        return firefoxPermissions(sql, this.protocol, this.profiles);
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
        switch (detectPlatform()) {
            case PlatformType.Windows: return [ `${getSystemDrive()}\\Users\\*\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\*\\` ];
            case PlatformType.Darwin: return [ `/Users/*/Library/Application Support/Firefox/Profiles/*/` ];
            case PlatformType.Linux: return [ `/home/*/.mozilla/firefox/*/`, `/home/*/.config/mozilla/firefox/*/`, `/home/*/snap/firefox/common/.mozilla/firefox/*/`, `/home/*/snap/firefox/common/.config/mozilla/firefox/*/` ];
            default: {
                console.warn(`Unsupported platform. Defaulting to '/home/*/.config/mozilla/firefox/*/'`);
                return [ "/home/*/.config/mozilla/firefox/*/" ];
            }
        }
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