/**
 * Application exported test functions
 */
export { testLevelLdb } from "../src/applications/leveldb/table";
export { testLevelWal } from "../src/applications/leveldb/wal";
export { testRecentFiles } from "../src/applications/libreoffice";
export { testReadTrace } from "../src/applications/anydesk/trace";
export { testReadConfig } from "../src/applications/anydesk/conf";
export { testReadOdlFiles } from "../src/applications/onedrive/odl";
export { testOneDrive } from "../src/applications/onedrive/onedrive";
export { testExtractSyncEngine } from "../src/applications/onedrive/sqlite";
export { testChromiumJsonFiles } from "../src/applications/chromium/json";
export { testChromiumPreferences } from "../src/applications/chromium/preferences";
export { testChromiumLocalStorage } from "../src/applications/chromium/level";
export { testChromiumSessions } from "../src/applications/chromium/sessions";
export { testChromiumSqlite } from "../src/applications/chromium/sqlite";
export { testFirefox } from "../src/applications/firefox/fox";
export { testChromiumCache } from "../src/applications/chromium/cache";
export { testRustDeskLogs } from "../src/applications/rustdesk/logs";
export { testRustDesk } from "../src/applications/rustdesk/rmm";

/**
 * Linux exported test functions
 */
export { testGetGnomeExtensions } from "../src/linux/gnome/extensions";
export { testGeditRecentFiles } from "../src/linux/gnome/gedit";
export { testRpmInfo } from "../src/linux/sqlite/rpm";
export { testFirmwareHistory } from "../src/linux/firmware";
export { testGnomeAppUsage } from "../src/linux/gnome/usage";
export { testParseGvfs } from "../src/linux/gnome/gvfs";
export { testQueryLogons } from "../src/linux/sqlite/wtmpdb";
export { testEpiphany } from "../src/linux/gnome/epiphany";
export { testPacmanInfo } from "../src/linux/pacman";
export { testDebInfo } from "../src/linux/deb";

/**
 * Windows exported test functions
 */
export { testPowerShellHistory } from "../src/windows/powershell";
export { testLogonsWindows } from "../src/windows/eventlogs/logons";
export { testParseMru } from "../src/windows/registry/recently_used";
export { testWindowsWifiNetworks } from "../src/windows/registry/wifi";
export { testGetRunKeys } from "../src/windows/registry/run";
export { testServiceInstalls } from "../src/windows/eventlogs/services";
export { testRdpLogons } from "../src/windows/eventlogs/rdp";
export { testParsePca } from "../src/windows/pca";
export { testDefenderQuarantineEventLog } from "../src/windows/eventlogs/defender";
export { testMsiInstalled } from "../src/windows/eventlogs/msi";
export { testExtractAppCrash } from "../src/windows/appcrash";
export { testUserAccessLogging } from "../src/windows/ese/ual";
/**
 * macOS exported test functions
 */
export { testHomebrew } from "../src/macos/homebrew";
export { testParseBom } from "../src/macos/bom";
export { testLuluRules } from "../src/macos/plist/lulu";
export { testEmondRules } from "../src/macos/plist/emond";

/**
 * HTTP exported test functions
 */
export { testCircluHashlookup } from "../src/http/circlu";
export { testCheckEolStatus } from "../src/http/eol";

/**
 * ESXi exported test functions
 */
export { testShellLogHistory } from "../src/esxi/logs/shell";
export { testGetVibs } from "../src/esxi/vib";
export { testSyslogEsxi } from "../src/esxi/logs/syslog";
export { testEsxiAccounts } from "../src/esxi/accounts";

/**
 * Filesystem exported test functions
 */
export { testDirectoryTree } from "../src/filesystem/tree";


export function testExpectEq(actual: unknown, expected: unknown, label: string): void {
    if (actual !== expected) {
        throw `Got ${String(actual)} expected ${String(expected)}.......${label} ❌`;
    }
}