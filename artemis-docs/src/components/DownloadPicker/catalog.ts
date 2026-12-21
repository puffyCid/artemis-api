import { Arch, Channel, Format, FormatOption, PlatformDefinition, PlatformId } from "./types";

/** Current stable version of artemis */
export const FALLBACK_STABLE_VERSION = "v0.20.0";

/** Artemis Git repo */
const REPO = "https://github.com/puffyCid/artemis";

/**
 * Most popular platforms supported by artemis
 */
export const PRIMARY_PLATFORMS: PlatformDefinition[] = [
    {
        id: "windows",
        name: "Windows",
        cue: "x64 & ARM",
        arches: ["x86_64", "aarch64"],
        formats: [
            { id: "msi", label: "MSI installer", stableOnly: true },
            { id: "executable", label: "Executable (ZIP)" },
        ]
    },
    {
        id: "macos",
        name: "macOS",
        cue: "Intel & Apple Silicon",
        arches: ["x86_64", "aarch64"],
        formats: [
            { id: "pkg", label: "PKG installer", stableOnly: true },
            { id: "executable", label: "Executable (tar.gz)" },
        ]
    },
    {
        id: "linux",
        name: "Linux",
        cue: "x64, ARM, musl",
        arches: ["x86_64", "aarch64"],
        formats: [
            { id: "deb", label: "DEB", stableOnly: true },
            { id: "rpm", label: "RPM", stableOnly: true },
            { id: "executable", label: "Executable (gnu)" },
            { id: "musl", label: "Executable (musl)" },
        ]
    }
];

/**
 * Other less common platforms supported by artemis
 */
export const MORE_PLATFORMS: PlatformDefinition[] = [
    {
        id: "freebsd",
        name: "FreeBSD",
        cue: "x64 & ARM",
        arches: ["x86_64", "aarch64"],
        formats: [{ id: "executable", label: "Executable (tar.gz)" }],
    },
    {
        id: "openbsd",
        name: "OpenBSD",
        cue: "Not in current releases",
        arches: ["x86_64"],
        formats: [{ id: "executable", label: "Executable (tar.gz)" }],
        note: "Supported by Artemis, but no GitHub release asset yet.",
    },
    {
        id: "esxi",
        name: "ESXi",
        cue: "Not in current releases",
        arches: ["x86_64"],
        formats: [{ id: "executable", label: "Executable" }],
        note: "Supported by Artemis, but no GitHub release asset yet.",
    },
    {
        id: "illumos",
        name: "Illumos",
        cue: "Not in current releases",
        arches: ["x86_64"],
        formats: [{ id: "executable", label: "Executable (tar.gz)" }],
        note: "Supported by Artemis, but no GitHub release asset yet.",
    },
];

/**
 * All supported platforms
 */
export const ALL_PLATFORMS: PlatformDefinition[] = [
    ...PRIMARY_PLATFORMS,
    ...MORE_PLATFORMS,
];

/**
 * Get `PlatformDefinition`
 * @param id `PlatformId` type
 * @returns `PlatformDefinition` or `undefined`
 */
export function getPlatform(id: PlatformId): PlatformDefinition | undefined {
    return ALL_PLATFORMS.find((plat) => plat.id === id);
}

/**
 * Return what formats should be visible depending on channel type (nightly vs stable)
 * @param platform `PlatformDefinition` type
 * @param channel `Channel` type
 * @param arch `Arch` type
 * @returns `FormatOptions` object
 */
export function visibleFormats(platform: PlatformDefinition, channel: Channel, arch: Arch): FormatOption[] {
    return platform.formats.filter((f) => !(channel === "nightly" && f.stableOnly) && isAvailable(platform.id, arch, f.id, channel));
}

/**
 * Make sure the platform, arch, format, and channel types are supported
 * @param platform `PlatformId`
 * @param arch `Arch`
 * @param format `Format`
 * @param channel `Channel`
 * @returns boolean value to indicate if artemis is available for provided platform
 */
export function isAvailable(platform: PlatformId, arch: Arch, format: Format, channel: Channel): boolean {
    // Nightly releases do not have packages
    if (channel === "nightly" && ["msi", "pkg", "deb", "rpm"].includes(format)) {
        return false;
    }

    switch (platform) {
        case "windows":
            return format === "msi" || format === "executable";
        case "macos":
            // Stable: PKG only. Nightly: executable only.
            return format === "pkg" || format === "executable";
        case "linux":
            if (format === "musl") return true;
            if (format === "rpm") return channel === "stable" && arch === "x86_64";
            if (format === "deb") return channel === "stable" && arch === "x86_64";
            if (format === "executable") return true;
            return false;
        case "freebsd":
            return format === "executable";
        case "openbsd":
        case "esxi":
        case "illumos":
            return false;
        default:
            return false;
    }
}

/**
 * Identify the filename for the download
 * @param platform `PlatformId`
 * @param arch `Arch`
 * @param format `Format`
 * @param channel `Channel`
 * @param [stableVersion=FALLBACK_STABLE_VERSION] Artemis version to download
 * @returns Artemis filename or `null`
 */
export function assetFilename(platform: PlatformId, arch: Arch, format: Format, channel: Channel, stableVersion = FALLBACK_STABLE_VERSION): string | null {
    if (!isAvailable(platform, arch, format, channel)) {
        return null;
    }
    const version = channel === "stable" ? stableVersion : "nightly";

    if (platform === "windows") {
        const target = `${arch}-pc-windows-msvc`;
        if (format === "msi") return `artemis-${target}.msi`;
        return channel === "stable"
            ? `artemis-${version}-${target}.zip`
            : `artemis-nightly-${target}.zip`;
    }

    if (platform === "macos") {
        const target = `${arch}-apple-darwin`;
        if (format === "pkg") return `artemis-${version}.${target}.pkg`;
        return channel === "stable"
            ? `artemis-${version}-${target}.tar.gz`
            : `artemis-nightly-${target}.tar.gz`;
    }

    if (platform === "linux") {
        if (format === "deb") return `artemis_${version}-1.deb`;
        if (format === "rpm") {
            return `artemis-${version}-1.${arch}-unknown-linux-gnu.rpm`;
        }
        const libc = format === "musl" ? "musl" : "gnu";
        const target = `${arch}-unknown-linux-${libc}`;
        return channel === "stable"
            ? `artemis-${version}-${target}.tar.gz`
            : `artemis-nightly-${target}.tar.gz`;
    }

    const os =
        platform === "freebsd"
            ? "freebsd"
            : platform === "openbsd"
                ? "openbsd"
                : platform === "illumos"
                    ? "illumos"
                    : "esxi";
    const target = `${arch}-unknown-${os}`;
    return channel === "stable"
        ? `artemis-${version}-${target}.tar.gz`
        : `artemis-nightly-${target}.tar.gz`;
}

/**
 * Return the download URL for the artemis binary
 * @param platform `PlatformId`
 * @param arch `Arch`
 * @param format `Format`
 * @param channel `Channel`
 * @param [stableVersion=FALLBACK_STABLE_VERSION] Artemis version to download
 * @returns The URL hosting the download or `null`
 */
export function downloadUrl(platform: PlatformId, arch: Arch, format: Format, channel: Channel, stableVersion = FALLBACK_STABLE_VERSION): string | null {
    const name = assetFilename(platform, arch, format, channel, stableVersion);
    if (!name) return null;

    if (channel === "nightly") {
        return `${REPO}/releases/download/nightly/${name}`;
    }

    return `${REPO}/releases/download/${stableVersion}/${name}`;
}

/**
 * Return the download SHA256 hash for the artemis binary
 * @param platform `PlatformId`
 * @param arch `Arch`
 * @param format `Format`
 * @param channel `Channel`
 * @param [stableVersion=FALLBACK_STABLE_VERSION] Artemis version to download
 * @returns The URL hosting the hash or `null`
 */
export function checksumUrl(platform: PlatformId, arch: Arch, format: Format, channel: Channel, stableVersion = FALLBACK_STABLE_VERSION): string | null {
    const url = downloadUrl(platform, arch, format, channel, stableVersion);

    return url ? `${url}.sha256` : null;
}

/**
 * Return the download info for the artemis binary
 * @param platform `PlatformId`
 * @param arch `Arch`
 * @param format `Format`
 * @param channel `Channel`
 * @param [stableVersion=FALLBACK_STABLE_VERSION] Artemis version to download
 * @returns Object that contains download info or `null`
 */
export function resolveDownload(platform: PlatformId, arch: Arch, format: Format, channel: Channel, stableVersion = FALLBACK_STABLE_VERSION): { filename: string; url: string; checksum: string; } | null {
    const filename = assetFilename(platform, arch, format, channel, stableVersion);
    const url = downloadUrl(platform, arch, format, channel, stableVersion);
    const checksum = checksumUrl(platform, arch, format, channel, stableVersion);

    if (!filename || !url || !checksum) return null;
    return { filename, url, checksum };
}

/**
 * Return the artemis binary release for a stable Artemis tag
 * @param stableVersion Artemis stable tag
 * @returns Release page URL
 */
export function stableReleasePage(stableVersion: string = FALLBACK_STABLE_VERSION): string {
    return `${REPO}/releases/tag/${stableVersion}`;
}

/** Artemis release page */
export const RELEASES_PAGE = `${REPO}/releases`;
/** Release page for nightly versions */
export const NIGHTLY_RELEASE_PAGE = `${REPO}/releases/tag/nightly`;