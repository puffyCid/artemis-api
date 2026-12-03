import { Accessor, PlatformType, readTextFile } from "../../../mod";
import { testExpectEq } from "../../../tests/error";
import { AnyDeskProfile, Config, TraceEntry } from "../../../types/applications/anydesk";
import { AccessorProtocol, EntryKind, SourceHandle } from "../../../types/filesystem/accessor";
import { getSystemDrive } from "../../environment/env";
import { FileError } from "../../filesystem/errors";
import { DirectoryTree } from "../../filesystem/tree";
import { detectPlatform } from "../../system/systeminfo";
import { readConfig } from "./conf";
import { readTrace } from "./trace";

interface AnyDeskLocation {
    path: string;
    configs: string[];
    traces: string[];
}

const SERVICE_FILES = { configs: [ "*.conf" ], traces: [ "*.trace" ] };
//const SERVICE_FILES = { configs: [ "*.conf" ], traces: [ "*.trace" ] };
const LOG_FILES = { configs: [], traces: [ "anydesk*.trace" ] };

const ANYDESK_PATHS: Record<PlatformType.Darwin | PlatformType.Windows | PlatformType.Linux, { user: AnyDeskLocation[], system: AnyDeskLocation[]; }> = {
    [ PlatformType.Windows ]: {
        user: [ { path: "Users/*/AppData/Roaming/AnyDesk", ...SERVICE_FILES } ],
        system: [ { path: "ProgramData/AnyDesk", ...SERVICE_FILES } ],
    },
    [ PlatformType.Darwin ]: {
        user: [ { path: "Users/*/.anydesk", ...SERVICE_FILES } ],
        system: [
            { path: "etc/anydesk", ...SERVICE_FILES },
            { path: "private/var/log", ...LOG_FILES } ]
    },
    [ PlatformType.Linux ]: {
        user: [
            { path: "home/*/.anydesk", ...SERVICE_FILES },
            { path: "root/.anydesk", ...SERVICE_FILES }
        ],
        system: [
            { path: "etc/anydesk", ...SERVICE_FILES },
            { path: "var/log", ...LOG_FILES }
        ]
    }
};

/**
 * Class to parse AnyDesk data
 */
export class AnyDesk {
    private profiles: AnyDeskProfile[] = [];
    private protocol: AccessorProtocol = AccessorProtocol.Host;
    private accessor = new Accessor();
    private source: SourceHandle | FileError;
    private platform: PlatformType = PlatformType.Windows;

    /**
     * Construct a `AnyDesk` object that can be used to parse AnyDesk data
     * @param [protocol=AccessorProtocol.Host] `AccessorProtocol` to use when accessing AnyDesk data. Default is `AccessorProtocol.Host`
     * @param [source_path="host:"] Default source path to use when accessing AnyDesk data. Default is `host:` which represents a live system.  
     * For disk image source the `source_path` should be absolute path to the disk image. Ex: `/evidence/fedora.qcow2`
     * @param alt_path Optional alternative path to AnyDesk directory
     * @returns `AnyDesk` instance class
     */
    constructor (protocol = AccessorProtocol.Host, source_path = "host:", alt_path?: string) {
        this.protocol = protocol;
        this.platform = detectPlatform();

        this.source = this.accessor.openSource(source_path, this.protocol);
        if (this.source instanceof FileError) {
            return;
        }

        const locations: AnyDeskLocation[] = alt_path !== undefined ? [ { path: alt_path, configs: [ "*.conf" ], traces: [ "*.trace" ] } ] : this.profilePath();
        for (const location of locations) {
            const matches = this.accessor.sourceGlobfs(this.source, location.path);
            if (matches instanceof FileError) {
                return;
            }

            for (const entry of matches) {
                // We want the base directory for AnyDesk artifacts
                if (entry.meta.kind !== EntryKind.Directory) {
                    continue;
                }

                const tree = DirectoryTree.fromEntry(this.accessor, this.source, entry);
                if (tree instanceof FileError) {
                    continue;
                }

                const version_account = this.version(tree);
                const profile: AnyDeskProfile = {
                    tree,
                    version: version_account.version,
                    account: version_account.account,
                    id: this.id(tree),
                    configs: location.configs,
                    traces: location.traces,
                };

                this.profiles.push(profile);
            }
        }
    }

    /**
     * Function to parse AnyDesk trace files. By default parses trace files at AnyDesk default paths
     * @returns Array of `TraceEntry`
     */
    public traceFiles(): TraceEntry[] {
        const results: TraceEntry[] = [];
        for (const profile of this.profiles) {
            readTrace(profile, results, profile.traces);
        }

        return results;
    }

    /**
     * Function to parse AnyDesk config files. By default parses config files at AnyDesk default paths
     * @param is_alt If you have provided an optional alternative directory containing the AnyDesk files. Set this to true
     * @returns Array of `Config`
     */
    public configs(): Config[] {
        const results: Config[] = [];
        for (const profile of this.profiles) {
            readConfig(profile, results, profile.configs);
        }

        return results;
    }

    /**
     * Return location for AnyDesk artifacts
     * @returns Array of `AnyDeskLocation`
     */
    private profilePath(): AnyDeskLocation[] {
        if (this.protocol === AccessorProtocol.Host && this.platform === PlatformType.Unknown) {
            console.warn(`Unsupported platform for AnyDesk`);
            return [];
        }

        const groups = this.protocol === AccessorProtocol.Host && this.platform !== PlatformType.Unknown
            ? [ ANYDESK_PATHS[ this.platform ] ]
            : [ ANYDESK_PATHS[ 0 ], ANYDESK_PATHS[ 1 ], ANYDESK_PATHS[ 2 ] ];

        const roots: AnyDeskLocation[] = [];
        for (const group of groups) {
            for (const location of [ ...group.user, ...group.system ]) {
                roots.push({ ...location, path: this.prefix(location.path) });
            }
        }

        return roots;
    }

    /**
     * Validate the path separators if running on live system
     * @param path Path associated with AnyDesk file
     * @returns Correct path with separator
     */
    private prefix(path: string): string {
        if (this.protocol !== AccessorProtocol.Host) {
            return path;
        }

        if (this.platform === PlatformType.Windows) {
            return `${getSystemDrive()}\\${path.replaceAll("/", "\\")}`;
        }

        return `/${path}`;
    }

    /**
     * Function to determine AnyDesk client version
     * @param platform OS `PlatformType`
     * @param path Path to base AnyDesk user config
     * @returns Version string or `ApplicationError`
     */
    private version(tree: DirectoryTree): { version: string, account: string; } {
        const file = tree.file("user.conf");
        if (file instanceof FileError) {
            return { version: "Unknown version", account: "Unknown Account" };
        }

        const text = readTextFile(file.handle);
        if (text instanceof FileError) {
            return { version: "Unknown version", account: "Unknown Account" };
        }

        const version_regex = /ad\.ui\.install\.new_update=.*/;
        let match = text.match(version_regex);
        if (match === null) {
            return { version: "Unknown version", account: "Unknown Account" };
        }

        const version_line = match?.at(0);
        if (version_line === undefined) {
            return { version: "Unknown version", account: "Unknown Account" };
        }

        const version = version_line.split("=").at(1);
        if (version === undefined) {
            return { version: "Unknown version", account: "Unknown Account" };
        }

        const account_regex = /ad\.account\.recent_logged_in_user=.*/;
        match = text.match(account_regex);
        if (match === null) {
            return { version, account: "Unknown Account" };
        }

        const account_line = match?.at(0);
        if (account_line === undefined) {
            return { version, account: "Unknown Account" };
        }

        const account = account_line.split("=").at(1);
        if (account === undefined) {
            return { version, account: "Unknown Account" };
        }

        return { version, account };
    }

    /**
     * Function to determine AnyDesk client ID
     * @param tree `DirectoryTree` object
     * @returns ID string
     */
    private id(tree: DirectoryTree): string {
        const file = tree.file("system.conf");
        if (file instanceof FileError) {
            return "Unknown ID";
        }

        const text_data = readTextFile(file.handle);
        if (text_data instanceof FileError) {
            return "Unknown ID";
        }

        const id_regex = /ad\.anynet\.id=.*/;
        const match = text_data.match(id_regex);
        if (match === null) {
            return "Unknown ID";
        }

        const id_line = match?.at(0);
        if (id_line === undefined) {
            return "Unknown ID";
        }

        const id_string = id_line.split("=").at(1);
        if (id_string === undefined) {
            return "Unknown ID";
        }

        return id_string;
    }
}

/**
 * Function to test the AnyDesk parsing  
 * This function should not be called unless you are developing the artemis-api  
 * Or want to validate the AnyDesk parsing
 */
export function testAnyDesk(): void {
    const test = "../../test_data/anydesk";
    const client = new AnyDesk(AccessorProtocol.Host, "host:", test);

    const configs = client.configs();
    const user = configs.find((row) => row.evidence.endsWith("user.conf"));
    const system = configs.find((row) => row.evidence.endsWith("system.conf"));

    testExpectEq(configs.length, 2, "config count");
    testExpectEq(user?.[ "ad.roster.discovered.view_type" ], "2", "config view type");
    testExpectEq(user?.[ "ad.ui.install.new_update" ], "7.1.0", "config version key");
    testExpectEq(user?.account, "cipice2205@dotxan.com", "config account");
    testExpectEq(user?.version, "7.1.0", "config version");
    testExpectEq(system?.[ "ad.inst.id" ], "34b44fe840517fc112b20e806a28ec18", "config install id");
    testExpectEq(system?.[ "ad.anynet.id" ], "633952986", "config anynet id");
    testExpectEq(system?.id, "633952986", "config id");

    const traces = client.traceFiles();
    const trace = traces.find((row) => row.message.startsWith("user_data_dir = /home/ubu/.anydesk"));
    testExpectEq(trace?.level, "info", "trace level");
    testExpectEq(trace?.code_function, "main", "trace function");
    testExpectEq(trace?.subfunction, "app.common_path", "trace subfunction");
    testExpectEq(trace?.account, "cipice2205@dotxan.com", "trace account");
    testExpectEq(trace?.version, "7.1.0", "trace version");
    testExpectEq(trace?.id, "633952986", "trace id");
    console.info(`  Function AnyDesk ✅`);

}