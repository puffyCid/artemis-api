import { Output, PlatformType, readTextFile, Accessor, OutputManager } from "../../../mod";
import { testExpectEq } from "../../../tests/error";
import { KeyInfo, OneDriveAccount, OneDriveLog, OnedriveProfile, OneDriveSyncEngineRecord } from "../../../types/applications/onedrive";
import { AccessorProtocol, EntryKind, SourceHandle } from "../../../types/filesystem/accessor";
import { getSystemDrive } from "../../environment/env";
import { FileError } from "../../filesystem/errors";
import { DirectoryTree, isFileEntry } from "../../filesystem/tree";
import { SystemError } from "../../system/error";
import { detectPlatform } from "../../system/systeminfo";
import { ApplicationError } from "../errors";
import { accountMacos, accountWindows } from "./config";
import { readOdlFiles } from "./odl";
import { extractSyncEngine } from "./sqlite";

interface OneDriveFiles {
    logs: string[];
    keys: string[];
    sync: string[];
    accounts: string[];
}

const WINDOWS_FILES: OneDriveFiles = {
    logs: [ "AppData/Local/Microsoft/OneDrive/logs/*/*odl*" ],
    keys: [ "AppData/Local/Microsoft/OneDrive/logs/*/general.keystore" ],
    sync: [ "AppData/Local/Microsoft/OneDrive/settings/*/SyncEngineDatabase.db" ],
    accounts: [ "NTUSER.DAT" ],
};

const MACOS_FILES: OneDriveFiles = {
    logs: [ "Library/Logs/OneDrive/*/*odl*" ],
    keys: [ "Library/Logs/OneDrive/*/general.keystore" ],
    sync: [ "Library/Application Support/OneDrive/settings/*/SyncEngineDatabase.db" ],
    accounts: [ "Library/Group Containers/*.OneDriveStandaloneSuite/Library/Preferences/*.plist" ],
};

const FILES: OneDriveFiles = {
    logs: [ "*odl*" ],
    keys: [ "general.keystore" ],
    sync: [ "SyncEngineDatabase.db" ],
    accounts: [ "NTUSER.DAT", "*.plist" ],
};

/**
 * Class to parse OneDrive artifacts
 */
export class OneDrive {
    private profiles: OnedriveProfile[] = [];
    private protocol: AccessorProtocol = AccessorProtocol.Host;
    private accessor = new Accessor();
    private source: SourceHandle | FileError;
    private platform: PlatformType = PlatformType.Windows;

    /**
     * Construct an `OneDrive` object that can parse all OneDrive supported artifacts for all users
     * @param [protocol=AccessorProtocol.Host] `AccessorProtocol` to use when accessing OneDrive data. Default is `AccessorProtocol.Host`
     * @param [source_path="host:"] Default source path to use when accessing OneDrive data. Default is `host:` which represents a live system.  
     * For disk image source the `source_path` should be absolute path to the disk image. Ex: `/evidence/fedora.qcow2`
     * @param alt_path Optional alternative path to OneDrive directory
     * @returns `OneDrive` instance class
     */
    constructor (protocol = AccessorProtocol.Host, source_path = "host:", alt_path?: string) {
        this.protocol = protocol;
        this.platform = detectPlatform();

        this.source = this.accessor.openSource(source_path, this.protocol);
        if (this.source instanceof FileError) {
            return;
        }

        const locations = alt_path !== undefined
            ? [ { path: alt_path, files: FILES } ]
            : this.profilePath();

        for (const location of locations) {
            const matches = this.accessor.sourceGlobfs(this.source, location.path);
            if (matches instanceof FileError) {
                continue;
            }

            for (const entry of matches) {
                // We want the base directory for OneDrive artifacts
                if (entry.meta.kind !== EntryKind.Directory) {
                    continue;
                }

                const tree = DirectoryTree.fromEntry(this.accessor, this.source, entry);
                if (tree instanceof FileError) {
                    continue;
                }

                const profile: OnedriveProfile = {
                    tree,
                    logs: location.files.logs,
                    keys: location.files.keys,
                    sync: location.files.sync,
                    accounts: location.files.accounts
                };

                this.profiles.push(profile);
            }
        }


    }

    /**
     * Function to parse OneDrive key files. 
    * @returns Array of `KeyInfo`
     */
    public keys(): KeyInfo[] {
        const keys: KeyInfo[] = [];

        for (const profile of this.profiles) {
            for (const pattern of profile.keys) {
                const matches = profile.tree.glob(pattern);
                if (matches instanceof FileError) {
                    continue;
                }

                for (const entry of matches) {
                    if (!isFileEntry(entry)) {
                        continue;
                    }

                    const text = readTextFile(entry.handle);
                    if (text instanceof FileError) {
                        console.warn(`Failed to read OneDrive key file '${entry.meta.display_path}': ${text}`);
                        continue;
                    }



                    try {
                        const values = JSON.parse(text) as Record<string, string | number>[];
                        for (const value of values) {
                            const found = value[ "key" ] ?? value[ "Key" ];
                            if (typeof found !== "string" || found === "") {
                                continue;
                            }

                            const info: KeyInfo = {
                                evidence: entry.meta.display_path,
                                key: found.replaceAll("\u0000", ""),
                            };
                            keys.push(info);
                            break;
                        }
                    } catch (e) {
                        console.warn(`Failed to parse OneDrive key file '${entry.meta.display_path}': ${e}`);
                        continue;
                    }
                }
            }
        }

        return keys;
    }

    /**
     * Function to parse OneDrive Log (ODL) files
     * @returns Array of `OneDriveLog`
     */
    public logs(): OneDriveLog[] {
        let logs: OneDriveLog[] = [];

        for (const profile of this.profiles) {
            for (const pattern of profile.logs) {
                const matches = profile.tree.glob(pattern);
                if (matches instanceof FileError) {
                    continue;
                }

                for (const entry of matches) {
                    if (!isFileEntry(entry) || this.source instanceof FileError) {
                        continue;
                    }

                    const values = readOdlFiles(entry, this.source, this.accessor);
                    if (values instanceof ApplicationError) {
                        continue;
                    }
                    logs = logs.concat(values);
                }
            }
        }

        return logs;
    }

    /**
     * Function to parse OneDrive Account info
     * @returns Array of `OneDriveAccount`
     */
    public accounts(): OneDriveAccount[] {
        const accounts: OneDriveAccount[] = [];

        for (const profile of this.profiles) {
            for (const pattern of profile.accounts) {
                const matches = profile.tree.glob(pattern);
                if (matches instanceof FileError) {
                    continue;
                }

                for (const entry of matches) {
                    if (!isFileEntry(entry) || this.source instanceof FileError) {
                        continue;
                    }

                    const account = entry.meta.filename.toLowerCase() === "ntuser.dat"
                        ? accountWindows(entry)
                        : accountMacos(entry, this.accessor, this.source);


                    if (account instanceof ApplicationError) {
                        console.warn(`Failed to parse OneDrive account '${entry.meta.display_path}': ${account}`);
                        continue;
                    }

                    accounts.push(...account);
                }
            }
        }

        return accounts;
    }

    /**
     * Function to parse OneDrive Sync databases
     * @returns Array of `OneDriveSyncEngineRecord`
     */
    public syncDatabase(): OneDriveSyncEngineRecord[] {
        let db: OneDriveSyncEngineRecord[] = [];

        for (const profile of this.profiles) {
            for (const pattern of profile.sync) {
                const db_file = profile.tree.file(pattern);
                if (db_file instanceof FileError) {
                    continue;
                }

                const values = extractSyncEngine(db_file, this.protocol);
                if (values instanceof ApplicationError) {
                    console.warn(`Failed to query OneDrive Sync Engine '${db_file.meta.display_path}': ${values}`);
                    continue;
                }
                db = db.concat(values);
            }
        }

        return db;
    }

    /**
     * Function that parses and timelines all OneDrive artifacts
     * @param format `Output` object to output results
     */
    public retrospect(format: Output): void {
        const manager = new OutputManager(format);

        const logs = this.logs();
        let status = manager.write_artifact(logs, "retrospect_onedrive_logs");
        if (status instanceof SystemError) {
            console.error(`Failed timeline OneDrive logs: ${status}`);
        }

        const sync = this.syncDatabase();
        status = manager.write_artifact(sync, "retrospect_onedrive_sync_database");
        if (status instanceof SystemError) {
            console.error(`Failed timeline OneDrive sync database: ${status}`);
        }

        const accounts = this.accounts();
        status = manager.write_artifact(accounts, "retrospect_onedrive_accounts");
        if (status instanceof SystemError) {
            console.error(`Failed timeline OneDrive accounts: ${status}`);
        }
    }

    /**
     * Return default location for OneDrive artifacts
     * @returns Object for OneDrive profile artifacts
     */
    private profilePath(): { path: string, files: OneDriveFiles; }[] {
        if (this.protocol !== AccessorProtocol.Host) {
            return [ { path: "Users/*", files: this.disk() } ];
        }

        if (this.platform === PlatformType.Darwin) {
            return [ { path: this.prefix("Users/*"), files: MACOS_FILES } ];
        }

        if (this.platform === PlatformType.Windows) {
            return [ { path: this.prefix("Users/*"), files: WINDOWS_FILES } ];
        }

        console.warn("Unsupported platform for OneDrive");
        return [];
    }

    /**
     * Return possible locations for OneDrive artifacts for disk images
     * @returns `OneDriveFiles`
     */
    private disk(): OneDriveFiles {
        return {
            logs: [ ...WINDOWS_FILES.logs, ...MACOS_FILES.logs ],
            keys: [ ...WINDOWS_FILES.keys, ...MACOS_FILES.keys ],
            sync: [ ...WINDOWS_FILES.sync, ...MACOS_FILES.sync ],
            accounts: [ ...WINDOWS_FILES.accounts, ...MACOS_FILES.accounts ]
        };
    }

    /**
     * Validate the path separators if running on live system
     * @param path Path associated with OneDrive file
     * @returns Correct path with separator
     */
    private prefix(path: string): string {
        if (this.platform === PlatformType.Windows) {
            return `${getSystemDrive()}\\${path.replaceAll("/", "\\")}`;
        }

        return `/${path}`;
    }
}

/**
 * Function to test the OneDrive class
 * This function should not be called unless you are developing the artemis-api  
 * Or want to validate the OneDrive parsing
 */
export function testOneDrive(): void {
    const client = new OneDrive(AccessorProtocol.Host, "host:", "../../test_data/DFIRArtifactMuseum/onedrive/24.175.0830.0001/mock");

    const accounts = client.accounts();
    const account = accounts.find((row) => row.account_id === "aaaaaaaaa");
    testExpectEq(account?.account_id, "aaaaaaaaa", "account id");
    testExpectEq(account?.evidence.endsWith("UBF8T346G9.OneDriveStandaloneSuite.plist"), true, "account file");

    const keys = client.keys();
    testExpectEq(keys.length, 1, "key count");
    testExpectEq(keys[ 0 ]?.evidence.endsWith("general.keystore"), true, "key file");

    testExpectEq(client.syncDatabase().length > 0, true, "sync rows");
    testExpectEq(client.logs().length > 0, true, "log rows");
    console.info(`  Function OneDrive ✅`);
}