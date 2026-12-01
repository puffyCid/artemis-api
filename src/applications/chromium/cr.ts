import { BrowserType, ChromiumAutofill, ChromiumBookmarks, ChromiumCache, ChromiumCookies, ChromiumDips, ChromiumDownloads, ChromiumFavicons, ChromiumHistory, ChromiumLocalStorage, ChromiumLogins, ChromiumProfiles, ChromiumSession, ChromiumShortcuts, Extension, Preferences } from "../../../types/applications/chromium";
import { AccessorProtocol, EntryKind, SourceHandle } from "../../../types/filesystem/accessor";
import { getSystemDrive } from "../../environment/env";
import { Accessor } from "../../filesystem/accessor";
import { FileError } from "../../filesystem/errors";
import { readTextFile } from "../../filesystem/files";
import { DirectoryTree } from "../../filesystem/tree";
import { SystemError } from "../../system/error";
import { Output, OutputManager } from "../../system/output";
import { detectPlatform, PlatformType } from "../../system/systeminfo";
import { ApplicationError, ErrorName } from "../errors";
import { chromiumCache } from "./cache";
import { chromiumBookmarks, chromiumExtensions } from "./json";
import { chromiumLocalStorage } from "./level";
import { chromiumPreferences } from "./preferences";
import { chromiumSessions } from "./sessions";
import { chromiumAutofill, chromiumCookies, chromiumDips, chromiumDownloads, chromiumFavicons, chromiumHistory, chromiumLogins, chromiumShortcuts } from "./sqlite";

/**
 * Class to extract Chromium browser information.  
 * Since many browsers are based on Chromium we can extend this class and reuse most of the parsers
 */
export class Chromium {
    protected readonly profiles: ChromiumProfiles[] = [];
    protected readonly protocol: AccessorProtocol = AccessorProtocol.Host;
    protected readonly accessor = new Accessor();
    protected readonly source: SourceHandle | FileError;
    private browser: BrowserType = BrowserType.CHROMIUM;
    protected readonly unfold: boolean;

    /**
     * Construct a `Chromium` object that can be used to parse browser data
     * @param [unfold=false] Enable Unfold URL parsing
     * @param [protocol=AccessorProtocol.Host]  `AccessorProtocol` instance to use. Default is `AccessorProtocol.Host`
     * @param [source_path="host:"] Path to source of the `FireFox` data. Default is `host:` which represents a live system
     * @param [browser=BrowserType.CHROMIUM] Chromium `BrowserType`
     * @param alt_path Optional alternative base directory to the `FireFox` data
     * @returns `Chromium` instance class
     */
    constructor (unfold = false, protocol = AccessorProtocol.Host, source_path = "host:", browser = BrowserType.CHROMIUM, alt_path?: string) {
        this.unfold = unfold;
        this.protocol = protocol;
        this.browser = browser;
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
                // We want the base directory for Chromium artifacts
                if (entry.meta.kind !== EntryKind.Directory) {
                    continue;
                }

                const tree = DirectoryTree.fromEntry(this.accessor, this.source, entry);
                if (tree instanceof FileError) {
                    continue;
                }

                const profile: ChromiumProfiles = {
                    tree,
                    database: new Map(),
                    version: this.version(tree),
                    browser: this.browser,
                };

                this.profiles.push(profile);
            }
        }
    }

    /**
     * Extract browser history
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumHistory`
     */
    public history(offset = 0, limit = 100): ChromiumHistory[] {
        const sql = `SELECT 
                  urls.id AS id, urls.url AS url, title, 
                  visit_count, typed_count, last_visit_time, 
                  visits.visit_time AS visit_time, hidden, 
                  visits.id AS visits_id, from_visit, 
                  transition, segment_id, visit_duration, opener_visit 
                FROM 
                  urls 
                JOIN visits ON urls.id = visits.url ORDER BY visits.id LIMIT ${limit} OFFSET ${offset}`;
        return chromiumHistory(sql, this.unfold, this.protocol, this.profiles);
    }

    /**
     * Extract Chromium browser downloads.
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of browser history
     */
    public downloads(offset = 0, limit = 100): ChromiumDownloads[] {
        const sql = `SELECT 
                      downloads.id AS downloads_id, guid, current_path, target_path, 
                      start_time, received_bytes, total_bytes, state, danger_type, 
                      interrupt_reason, hash, end_time, opened, last_access_time, 
                      transient, referrer, site_url, tab_url, tab_referrer_url, 
                      http_method, by_ext_id, by_ext_name, etag, last_modified, 
                      mime_type, original_mime_type, url
                      chain_index, downloads_url_chains.id AS downloads_url_chain_id
                    FROM 
                      downloads 
                    JOIN downloads_url_chains ON downloads_url_chains.id = downloads.id
                    ORDER BY downloads.id, downloads_url_chains.chain_index
                    LIMIT ${limit} OFFSET ${offset}`;
        return chromiumDownloads(sql, this.protocol, this.profiles);
    }

    /**
     * Extract Chromium browser cookies
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumCookies`
     */
    public cookies(offset = 0, limit = 100): ChromiumCookies[] {
        const sql = `SELECT * FROM cookies LIMIT ${limit} OFFSET ${offset}`;
        return chromiumCookies(sql, this.protocol, this.profiles);
    }

    /**
     * Function to parse Chromium AutoFill information. 
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumAutofill` 
     */
    public autofill(offset = 0, limit = 100): ChromiumAutofill[] {
        const sql = `SELECT 
                        name, value, date_created, 
                        date_last_used, count, 
                        value_lower from autofill 
                     LIMIT ${limit} OFFSET ${offset}`;
        return chromiumAutofill(sql, this.protocol, this.profiles);
    }

    /**
     * Function to parse Chromium Favicons information. 
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumFavicons` 
     */
    public favicons(offset = 0, limit = 100): ChromiumFavicons[] {
        const sql = `SELECT 
                        favicons.url AS url, 
                        icon_mapping.page_url AS page_url, 
                        MAX(favicon_bitmaps.last_updated) AS last_updated 
                    FROM 
                        icon_mapping 
                    JOIN favicons ON favicons.id = icon_mapping.icon_id 
                    JOIN favicon_bitmaps ON favicon_bitmaps.icon_id = favicons.id 
                    GROUP BY icon_mapping.id 
                    ORDER BY icon_mapping.id LIMIT ${limit} OFFSET ${offset}`;
        return chromiumFavicons(sql, this.protocol, this.profiles);
    }

    /**
     * Function to parse Chromium Shortcut information. 
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumShortcuts` 
     */
    public shortcuts(offset = 0, limit = 100): ChromiumShortcuts[] {
        const sql = `SELECT 
                        id, text, fill_into_edit, url, 
                        contents, description, type, 
                        keyword, last_access_time 
                     FROM omni_box_shortcuts 
                     ORDER BY id 
                     LIMIT ${limit} OFFSET ${offset}`;
        return chromiumShortcuts(sql, this.protocol, this.profiles);
    }

    /**
     * Function to parse Chromium Login information. 
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumLogins` 
     */
    public logins(offset = 0, limit = 100): ChromiumLogins[] {
        const sql = `SELECT * from logins LIMIT ${limit} OFFSET ${offset}`;
        return chromiumLogins(sql, this.protocol, this.profiles);
    }

    /**
     * Function to parse Chromium Detect Incidental Party State (DIPS) information
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumDips` 
     */
    public dips(offset = 0, limit = 100): ChromiumDips[] {
        const sql = `SELECT * from bounces LIMIT ${limit} OFFSET ${offset}`;
        return chromiumDips(sql, this.protocol, this.profiles);
    }

    /**
     * Get installed Chromium extensions
     * @returns Array of parsed extensions
     */
    public extensions(): Extension[] {
        return chromiumExtensions(this.profiles);
    }

    /**
     * Get Chromium Preferences
     * @returns Array of `Preferences` for each user
     */
    public preferences(): Preferences[] {
        return chromiumPreferences(this.profiles);
    }

    /**
     * Get Chromium Bookmarks
     * @returns Array of `ChromiumBookmarks` for each user
     */
    public bookmarks(): ChromiumBookmarks[] {
        return chromiumBookmarks(this.profiles);
    }

    /**
     * Get Chromium Local Storage
     * @returns Array of `ChromiumLocalStorage` for each user
     */
    public localStorage(): ChromiumLocalStorage[] {
        if (this.source instanceof FileError) {
            return [];
        }
        return chromiumLocalStorage(this.profiles, this.accessor, this.source);
    }

    /**
     * Get Chromium Sessions
     * @returns Array of `ChromiumSession` for each user
     */
    public sessions(): ChromiumSession[] {
        if (this.source instanceof FileError) {
            return [];
        }
        return chromiumSessions(this.profiles, this.accessor, this.source);
    }

    public cache(): ChromiumCache[] {
        if (this.source instanceof FileError) {
            return [];
        }
        return chromiumCache(this.profiles, this.accessor, this.source);
    }

    /**
     * Function to timeline all Chromium artifacts. Similar to [Hindsight](https://github.com/obsidianforensics/hindsight)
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
            const status = manager.write_artifact(entries, `retrospect_${this.browser}_history`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline ${this.browser} history: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.cookies(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_${this.browser}_cookies`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline ${this.browser} cookies: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.downloads(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_${this.browser}_downloads`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline ${this.browser} downloads: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.autofill(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_${this.browser}_autofill`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline ${this.browser} autofill: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.logins(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_${this.browser}_logins`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline ${this.browser} logins: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.dips(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_${this.browser}_dips`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline ${this.browser} dips: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.favicons(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_${this.browser}_favicons`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline ${this.browser} favicons: ${status}`);
            }
            offset += limit;
        }

        offset = 0;
        while (true) {
            const entries = this.shortcuts(offset, limit);
            if (entries.length === 0) {
                break;
            }
            const status = manager.write_artifact(entries, `retrospect_${this.browser}_shortcuts`);
            if (status instanceof SystemError) {
                console.error(`Failed timeline ${this.browser} shortcuts: ${status}`);
            }
            offset += limit;
        }

        const ext = this.extensions();
        let status = manager.write_artifact(ext, `retrospect_${this.browser}_extensions`);
        if (status instanceof SystemError) {
            console.error(`Failed timeline ${this.browser} extensions: ${status}`);
        }

        const prefs = this.preferences();
        status = manager.write_artifact(prefs, `retrospect_${this.browser}_preferences`);
        if (status instanceof SystemError) {
            console.error(`Failed timeline ${this.browser} preferences: ${status}`);
        }

        const books = this.bookmarks();
        status = manager.write_artifact(books, `retrospect_${this.browser}_bookmarks`);
        if (status instanceof SystemError) {
            console.error(`Failed timeline ${this.browser} bookmarks: ${status}`);
        }

        const level = this.localStorage();
        status = manager.write_artifact(level, `retrospect_${this.browser}_localstorage`);
        if (status instanceof SystemError) {
            console.error(`Failed timeline ${this.browser} localstorage: ${status}`);
        }

        const sess = this.sessions();
        status = manager.write_artifact(sess, `retrospect_${this.browser}_sessions`);
        if (status instanceof SystemError) {
            console.error(`Failed timeline ${this.browser} sessions: ${status}`);
        }

        const cache = this.cache();
        status = manager.write_artifact(cache, `retrospect_${this.browser}_cache`);
        if (status instanceof SystemError) {
            console.error(`Failed timeline ${this.browser} cache: ${status}`);
        }

        status = manager.finalize();
        if (status instanceof SystemError) {
            console.error(`Failed to finalize output ${this.browser}: ${status}`);
        }
    }

    private profilePath(): string[] {
        let browser_error;
        switch (this.browser) {
            case BrowserType.BRAVE: {
                browser_error = new ApplicationError(`BRAVE`, "").name;
                break;
            }
            case BrowserType.CHROME: {
                browser_error = new ApplicationError(`CHROME`, "").name;
                break;
            }
            case BrowserType.COMET: {
                browser_error = new ApplicationError(`COMET`, "").name;
                break;
            }
            case BrowserType.EDGE: {
                browser_error = new ApplicationError(`EDGE`, "").name;
                break;
            }
            default: {
                browser_error = new ApplicationError(`CHROMIUM`, "").name;
                break;
            }
        }

        return this.browser_path(browser_error);

    }

    /**
     * Function to determine browser version
     * @param tree `DirectoryTree` object
     * @returns Version number
     */
    private version(tree: DirectoryTree): string {
        const file = tree.file("Last Version");
        if (file instanceof FileError) {
            return "Unknown Version";
        }

        // Version is just a single line
        const text_data = readTextFile(file.handle);
        if (text_data instanceof FileError) {
            return "Unknown Version";
        }

        return text_data;
    }

    /**
     * Function to identify base paths to Chromium based browsers
     * @param platform OS `PlatformType`
     * @param browser_type Chromium based `BrowserType`
     * @param browser_error `BrowserType` ErrorName
     * @returns Glob to base directory for all users associated with the browser  or `ApplicationError`
     */
    private browser_path(browser_error: ErrorName): string[] {
        const platform = detectPlatform();

        if (platform === PlatformType.Darwin) {
            if (this.browser === BrowserType.CHROME) {
                return [ "/Users/*/Library/Application Support/Google/Chrome" ];
            } else if (this.browser === BrowserType.EDGE) {
                return [ "/Users/*/Library/Application Support/Microsoft Edge" ];
            } else if (this.browser === BrowserType.CHROMIUM) {
                return [ "/Users/*/Library/Application Support/Chromium" ];
            } else if (this.browser === BrowserType.COMET) {
                return [ "/Users/*/Library/Application Support/Perplexity/Comet" ];
            } else if (this.browser === BrowserType.BRAVE) {
                return [ "/Users/*/Library/Application Support/BraveSoftware/Brave-Browser" ];
            }

            console.warn(`'${browser_error}': 'Unsupported macOS browser! '${this.browser}'`);
            return [];
        }

        if (platform === PlatformType.Linux) {
            if (this.browser === BrowserType.CHROME) {
                return [ "/home/*/.config/Google/Chrome" ];
            } else if (this.browser === BrowserType.EDGE) {
                return [ "/home/*/.config/Microsoft Edge" ];
            } else if (this.browser === BrowserType.CHROMIUM) {
                return [ "/home/*/.config/chromium/" ];
            } else if (this.browser === BrowserType.COMET) {
                return [ "/home/*/.config/Perplexity/Comet" ];
            } else if (this.browser === BrowserType.BRAVE) {
                return [ "/home/*/.config/BraveSoftware/Brave-Browser" ];
            }

            console.warn(`'${browser_error}': 'Unsupported Linux browser! '${this.browser}'`);
            return [];
        }

        if (platform === PlatformType.Windows) {
            const drive = getSystemDrive();
            if (this.browser === BrowserType.CHROME) {
                return [ `${drive}\\Users\\*\\AppData\\Local\\Google\\Chrome\\User Data` ];
            } else if (this.browser === BrowserType.EDGE) {
                return [ `${drive}\\Users\\*\\AppData\\Local\\Microsoft\\Edge\\User Data` ];
            } else if (this.browser === BrowserType.CHROMIUM) {
                return [ `${drive}\\Users\\*\\AppData\\Local\\Chromium\\User Data` ];
            } else if (this.browser === BrowserType.COMET) {
                return [ `${drive}\\Users\\*\\AppData\\Local\\Perplexity\\Comet\\User Data` ];
            } else if (this.browser === BrowserType.BRAVE) {
                return [ `${drive}\\Users\\*\\AppData\\Local\\BraveSoftware\\Brave - Browser\\User Data` ];
            }

            console.warn(`'${browser_error}': 'Unsupported Windows browser! '${this.browser}'`);
            return [];
        }

        console.warn(`'${browser_error}': Unsupported ${platform} browser! ${this.browser}`);
        return [];
    }
};