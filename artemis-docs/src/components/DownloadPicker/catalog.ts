import { Arch, Channel, Format, FormatOption, PlatformDefinition, PlatformId } from "./types";

/** Current stable version of artemis */
export const STABLE_VERSION = "v0.20.0";

/** Artemis Git repo */
const REPO = "https://github.com/puffyCid/artemis";

/**
 * Most popular platforms support by artemis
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
        cue: "Executable",
        arches: ["x86_64"],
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
export function getPlatforms(id: PlatformId): PlatformDefinition | undefined {
    return ALL_PLATFORMS.find((plat) => plat.id === id);
}

/**
 * Return what formats should be visible depending on channel type (nightly vs stable)
 * @param platform `PlatformDefinition` type
 * @param channel `Channel` type
 * @returns `FormatOptions` object
 */
export function visibleFormats(platform: PlatformDefinition, channel: Channel): FormatOption[] {
    return platform.formats.filter((f) => !(channel === "nightly" && f.stableOnly))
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
            // Stable: PKG only. Nightly: tarball only.
            if (channel === "stable") return format === "pkg";
            return format === "executable";
        case "linux":
            if (format === "musl") return arch === "x86_64";
            if (format === "rpm") return channel === "stable" && arch === "x86_64";
            if (format === "deb") return channel === "stable" && arch === "x86_64";
            if (format === "executable") return true;
            return false;
        case "freebsd":
            return format === "executable" && arch === "x86_64";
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
 * @returns Artemis filename
 */
export function assetFilename(platform: PlatformId, arch: Arch, format: Format, channel: Channel): string {
    const version = channel === "stable" ? STABLE_VERSION : "nightly";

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
        return `artemis-nightly-${target}.tar.gz`;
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
 * @returns The URL hosting the download
 */
export function downloadUrl(platform: PlatformId, arch: Arch, format: Format, channel: Channel): string {
    const name = assetFilename(platform, arch, format, channel);

    if (channel === "nightly") {
        return `${REPO}/releases/download/nightly/${name}`;
    }

    return `${REPO}/releases/latest/download/${name}`;
}

/**
 * Return the download SHA256 hash for the artemis binary
 * @param platform `PlatformId`
 * @param arch `Arch`
 * @param format `Format`
 * @param channel `Channel`
 * @returns The URL hosting the hash
 */
export function checksumUrl(platform: PlatformId, arch: Arch, format: Format, channel: Channel): string {
    return `${downloadUrl(platform, arch, format, channel)}.sha256`;
}

/** Artemis release page */
export const RELEASES_PAGE = `${REPO}/releases`;
/** Release page for nightly versions */
export const NIGHTLY_RELEASE_PAGE = `${REPO}/releases/tag/nightly`;