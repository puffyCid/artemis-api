export type DocsChannel = "stable" | "nightly";

export interface DocsReleaseFields {
    channel: DocsChannel;
    version: string;
    stableVersion: string;
    versions: string[];
}

const FALLBACK: DocsReleaseFields = {
    channel: "nightly",
    version: "nightly",
    stableVersion: "v0.20.0",
    versions: [],
};

/**
 * Function to get documentation metadata
 * @param customFields Read the documentation metadata from docusaurus
 * @returns `DocsReleaseFields`
 */
export function readDocsRelease(customFields: Record<string, unknown> | undefined): DocsReleaseFields {
    if (!customFields) {
        return FALLBACK;
    }

    const channel = customFields.channel === "stable" ? "stable" : "nightly";
    const stableVersion =
        typeof customFields.stableVersion === "string" && customFields.stableVersion.length > 0
            ? customFields.stableVersion
            : FALLBACK.stableVersion;
    const version =
        typeof customFields.version === "string" && customFields.version.length > 0
            ? customFields.version
            : channel === "stable"
                ? stableVersion
                : "nightly";
    const versions = Array.isArray(customFields.versions)
        ? customFields.versions.filter((entry): entry is string => typeof entry === "string")
        : [];

    return { channel, version, stableVersion, versions };
}