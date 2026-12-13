/** Artemis release type */
export type Channel = "stable" | "nightly";

/** OS target */
export type PlatformId =
    "windows" 
    | "macos" 
    | "linux" 
    | "freebsd" 
    | "openbsd"
    | "esxi"
    | "illumos"

export type Arch = "x86_64" | "aarch64";

/** Release format type */
export type Format = "executable" | "msi" | "pkg" | "deb" | "rpm" | "musl";

export type FormatOption = {
    id: Format;
    label: string;
    stableOnly?: boolean;
};

export type PlatformDefinition = {
    id: PlatformId;
    name: string;
    cue: string;
    arches: Arch[];
    formats: FormatOption[];
    note?: string;
};

export type DownloadSelection = {
    channel: Channel;
    platform: PlatformId;
    arch: Arch;
    format: Format;
};