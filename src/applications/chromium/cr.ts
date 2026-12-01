import { testExpectEq } from "../../../tests/error";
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
import { chromiumCache } from "./cache";
import { chromiumBookmarks, chromiumExtensions } from "./json";
import { chromiumLocalStorage } from "./level";
import { chromiumPreferences } from "./preferences";
import { chromiumSessions } from "./sessions";
import { chromiumAutofill, chromiumCookies, chromiumDips, chromiumDownloads, chromiumFavicons, chromiumHistory, chromiumLogins, chromiumShortcuts } from "./sqlite";

const BROWSER_PATH: Record<BrowserType, { windows: string[]; macos: string[]; linux: string[]; }> = {
    [ BrowserType.CHROME ]: {
        windows: [ "Users/*/AppData/Local/Google/Chrome/User Data" ],
        macos: [ "Users/*/Library/Application Support/Google/Chrome" ],
        linux: [ "home/*/.config/google-chrome", "home/*/.var/app/com.google.Chrome/config/google-chrome" ],
    },
    [ BrowserType.EDGE ]: {
        windows: [ "Users/*/AppData/Local/Microsoft/Edge/User Data" ],
        macos: [ "Users/*/Library/Application Support/Microsoft Edge" ],
        linux: [ "home/*/.config/microsoft-edge" ],
    },
    [ BrowserType.CHROMIUM ]: {
        windows: [ "Users/*/AppData/Local/Chromium/User Data" ],
        macos: [ "Users/*/Library/Application Support/Chromium" ],
        linux: [ "home/*/.config/chromium", "home/*/snap/chromium/common/chromium", "home/*/.var/app/org.chromium.Chromium/config/chromium" ],
    },
    [ BrowserType.BRAVE ]: {
        windows: [ "Users/*/AppData/Local/BraveSoftware/Brave-Browser/User Data" ],
        macos: [ "Users/*/Library/Application Support/BraveSoftware/Brave-Browser" ],
        linux: [ "home/*/.config/BraveSoftware/Brave-Browser", "home/*/.var/app/com.brave.Browser/config/BraveSoftware/Brave-Browser" ],
    },
    [ BrowserType.COMET ]: {
        windows: [ "Users/*/AppData/Local/Perplexity/Comet/User Data" ],
        macos: [ "Users/*/Library/Application Support/Perplexity/Comet" ],
        linux: [ "home/*/.config/Perplexity/Comet" ],
    }
};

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
                continue;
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
        return chromiumHistory(this.unfold, this.protocol, this.profiles, offset, limit);
    }

    /**
     * Extract Chromium browser downloads.
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of browser history
     */
    public downloads(offset = 0, limit = 100): ChromiumDownloads[] {
        return chromiumDownloads(this.protocol, this.profiles, limit, offset);
    }

    /**
     * Extract Chromium browser cookies
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumCookies`
     */
    public cookies(offset = 0, limit = 100): ChromiumCookies[] {
        return chromiumCookies(this.protocol, this.profiles, limit, offset);
    }

    /**
     * Function to parse Chromium AutoFill information. 
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumAutofill` 
     */
    public autofill(offset = 0, limit = 100): ChromiumAutofill[] {
        return chromiumAutofill(this.protocol, this.profiles, limit, offset);
    }

    /**
     * Function to parse Chromium Favicons information. 
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumFavicons` 
     */
    public favicons(offset = 0, limit = 100): ChromiumFavicons[] {
        return chromiumFavicons(this.protocol, this.profiles, limit, offset);
    }

    /**
     * Function to parse Chromium Shortcut information. 
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumShortcuts` 
     */
    public shortcuts(offset = 0, limit = 100): ChromiumShortcuts[] {
        return chromiumShortcuts(this.protocol, this.profiles, limit, offset);
    }

    /**
     * Function to parse Chromium Login information. 
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumLogins` 
     */
    public logins(offset = 0, limit = 100): ChromiumLogins[] {
        return chromiumLogins(this.protocol, this.profiles, limit, offset);
    }

    /**
     * Function to parse Chromium Detect Incidental Party State (DIPS) information
     * @param [offset=0] Starting db offset. Default is zero
     * @param [limit=100] How many records to return. Default is 100
     * @returns Array of `ChromiumDips` 
     */
    public dips(offset = 0, limit = 100): ChromiumDips[] {
        return chromiumDips(this.protocol, this.profiles, limit, offset);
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
        const paths = BROWSER_PATH[ this.browser ];

        if (this.protocol !== AccessorProtocol.Host) {
            return [ ...paths.windows, ...paths.macos, ...paths.linux ];
        }

        const platform = detectPlatform();
        if (platform === PlatformType.Windows) {
            const drive = getSystemDrive();
            return paths.windows.map((path) => `${drive}\\${path.replaceAll("/", "\\")}`);
        }

        if (platform === PlatformType.Darwin) {
            return paths.macos.map((path) => `/${path}`);
        }

        if (platform === PlatformType.Linux) {
            return paths.linux.map((path) => `/${path}`);
        }

        console.warn(`Unsupported ${platform} platform for ${this.browser}`);
        return [];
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
};

/**
 * Function to test the Chromium parsing
 * This function should not be called unless you are developing the artemis-api
 * Or want to validate the Chromium parsing
 */
export function testChromium(): void {
    const epoch = "1970-01-01T00:00:00.000Z";
    let client = new Chromium(false, AccessorProtocol.Host, "host:", BrowserType.EDGE, "../../test_data/edge");

    const history = client.history(0, 100);
    testExpectEq(history.length, 56, "history count");
    testExpectEq(history.filter((row) => row.datetime === epoch).length, 0, "history epoch rows");
    testExpectEq(history[ 0 ]?.version, "Unknown Version", "history version (no Last Version file)");
    testExpectEq(client.history(50, 100).length, 6, "history offset");

    const post = history.find((row) => row.url === "https://www.washingtonpost.com/latest-headlines/");
    testExpectEq(post?.title, "Latest From The Post - The Washington Post", "history title");
    testExpectEq(post?.visits_id, 22, "history visits_id");
    testExpectEq(post?.visit_count, 4, "history visit_count");
    testExpectEq(post?.visit_duration, 454561, "history visit_duration");
    testExpectEq(post?.datetime, "2025-11-02T22:34:38.545Z", "history datetime");
    testExpectEq(post?.evidence.startsWith("host:"), true, "history evidence");
    testExpectEq(post?.evidence.endsWith("v141/History"), true, "history evidence file");
    console.info("  Function history ✅");

    const downloads = client.downloads(0, 100);
    testExpectEq(downloads.length, 6, "downloads count");
    const osquery = downloads.find((row) => row.url === "https://pkg.osquery.io/darwin/osquery-5.19.0.pkg");
    testExpectEq(osquery?.id, 2, "downloads id");
    testExpectEq(osquery?.downloads_url_chain_id, 2, "downloads chain id");
    testExpectEq(osquery?.chain_index, 0, "downloads chain index");
    testExpectEq(osquery?.target_path, "/Users/android/Downloads/osquery-5.19.0.pkg", "downloads path");
    testExpectEq(osquery?.total_bytes, 25507645, "downloads size");
    testExpectEq(osquery?.datetime, "2025-11-02T22:37:46.277Z", "downloads datetime");
    const redirect = downloads.find((row) => row.id === 2 && row.chain_index === 1);
    testExpectEq(redirect?.url, "https://pkg.osquerypackages.com/darwin/osquery-5.19.0.pkg", "downloads redirect url");
    console.info("  Function downloads ✅");

    const cookies = client.cookies(0, 500);
    testExpectEq(cookies.length, 251, "cookies count");
    testExpectEq(cookies.filter((row) => row.expires === epoch).length, 0, "cookies epoch expiry");
    const ruby = cookies.find((row) => row.name === "__rubyUX");
    testExpectEq(ruby?.host_key, "ntp.msn.com", "cookie host");
    testExpectEq(ruby?.path, "/edge", "cookie path");
    testExpectEq(ruby?.creation, "2025-10-15T04:41:15.168Z", "cookie creation");
    testExpectEq(ruby?.expires, "2025-12-14T04:41:15.000Z", "cookie expiry");
    testExpectEq(ruby?.datetime, "2025-12-14T04:41:15.000Z", "cookie datetime");
    testExpectEq(ruby?.is_secure, false, "cookie secure");
    testExpectEq(ruby?.is_httponly, false, "cookie httponly");
    testExpectEq(ruby?.samesite, -1, "cookie samesite");
    console.info("  Function cookies ✅");

    const favicons = client.favicons(0, 5000);
    testExpectEq(favicons.length, 1345, "favicons count");
    testExpectEq(favicons.filter((row) => row.datetime === epoch).length, 0, "favicons epoch rows");
    testExpectEq(client.favicons(0, 100).length, 100, "favicons limit");
    testExpectEq(client.favicons(1300, 100).length, 45, "favicons offset");
    const cyber = favicons.find((row) => row.page_url === "https://github.com/gchq/CyberChef");
    testExpectEq(cyber?.url, "https://github.githubassets.com/favicons/favicon.svg", "favicon url");
    testExpectEq(cyber?.datetime, "2025-11-04T00:59:37.040Z", "favicon datetime");
    console.info("  Function favicons ✅");

    const shortcuts = client.shortcuts(0, 200);
    testExpectEq(shortcuts.length, 98, "shortcuts count");
    const sharp = shortcuts.find((row) => row.text === "sharphound github");
    testExpectEq(sharp?.shortcut_type, "Search History", "shortcut type");
    testExpectEq(sharp?.datetime, "2025-09-26T23:16:28.785Z", "shortcut datetime");
    testExpectEq(sharp?.url.startsWith("https://www.bing.com/search?q=sharphound+github"), true, "shortcut url");
    console.info("  Function shortcuts ✅");

    const dips = client.dips(0, 100);
    testExpectEq(dips.length, 33, "dips count");
    testExpectEq(dips.filter((row) => row.datetime === epoch).length, 0, "dips epoch rows");
    const lib = dips.find((row) => row.site === "lib.rs");
    testExpectEq(lib?.datetime, "2025-10-09T00:12:18.584Z", "dips datetime");
    testExpectEq(lib?.first_user_interaction, "2025-10-09T00:12:18.584Z", "dips first interaction");
    testExpectEq(lib?.last_user_interaction, "2025-10-09T00:15:45.200Z", "dips last interaction");
    testExpectEq(lib?.first_site_storage, epoch, "dips missing site storage");
    testExpectEq(lib?.last_web_authn_assertion, epoch, "dips null webauthn");
    console.info("  Function dips ✅");

    testExpectEq(client.logins(0, 100).length, 0, "logins count");
    testExpectEq(client.autofill(0, 100).length, 0, "autofill count");
    console.info("  Function logins and autofill ✅");

    const bookmarks = client.bookmarks();
    testExpectEq(bookmarks.length, 1, "bookmarks count");
    testExpectEq(bookmarks[ 0 ]?.name, "Download the DuckDuckGo Browser for Mac", "bookmark name");
    testExpectEq(bookmarks[ 0 ]?.bookmark_type, "Bookmark Bar", "bookmark type");
    testExpectEq(bookmarks[ 0 ]?.date_added, "2025-11-02T22:47:41.328Z", "bookmark added");
    testExpectEq(bookmarks[ 0 ]?.url, "https://duckduckgo.com/mac?origin=funnel_home_bing__hero", "bookmark url");

    const extensions = client.extensions();
    testExpectEq(extensions.length, 3, "extensions count");
    const ublock = extensions.find((row) => row.name === "uBlock Origin");
    testExpectEq(ublock?.extension_version, "2025.1015.67.0", "extension version");
    testExpectEq(extensions.some((row) => row.name === "__MSG_extName__"), true, "unlocalized extension name");
    console.info("  Function bookmarks and extensions ✅");

    const prefs = client.preferences();
    testExpectEq(prefs.length, 36, "preferences count");
    const github = prefs.find((row) => row.url === "https://github.com:443,*");
    testExpectEq(github?.name, "Profile 2", "preferences profile");
    testExpectEq(github?.created_version, "140.0.3485.81", "preferences created version");
    testExpectEq(github?.preferences_created, "2025-10-15T04:41:14.435Z", "preferences created");
    testExpectEq(github?.exception_category, "App Banner", "preferences category");
    testExpectEq(github?.datetime, "2025-11-02T22:37:57.577Z", "preferences datetime");
    console.info("  Function preferences ✅");

    const sessions = client.sessions();
    testExpectEq(sessions.length, 115, "sessions count");
    const tab = sessions.find((row) => row.url.includes("nuclear-testing-trump-energy-secretary") && row.evidence.endsWith("Session_13406596486318013"));
    testExpectEq(tab?.title, "Trump energy secretary says no nuclear blast tests for now - The Washington Post", "session title");
    testExpectEq(tab?.datetime, "2025-11-02T22:35:31.940Z", "session datetime");

    const storage = client.localStorage();
    testExpectEq(storage.length, 587, "local storage count");
    testExpectEq(storage.some((row) => row.origin === "_https://www.cnn.com"), true, "local storage origin");
    testExpectEq(storage.some((row) => row.origin === "_https://www.bing.com" && row.key === "eventLogQueue_Online"), true, "local storage key");
    console.info("  Function sessions and local storage ✅");

    client = new Chromium(false, AccessorProtocol.Host, "host:", BrowserType.BRAVE, "../../test_data/brave");
    const cache = client.cache();
    testExpectEq(cache.length, 335, "cache count");
    testExpectEq(cache.filter((row) => row.datetime === epoch).length, 0, "cache epoch rows");
    testExpectEq(cache.some((row) => row.message === "URL cache 'https://cdn.search.brave.com/serp/v3/_app/immutable/chunks/BEuplZ1t.js'"), true, "cache url");
    console.info("  Function cache ✅");
}