import React, { useMemo, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import {
  MORE_PLATFORMS,
  NIGHTLY_RELEASE_PAGE,
  PRIMARY_PLATFORMS,
  RELEASES_PAGE,
  getPlatform,
  resolveDownload,
  stableReleasePage,
  visibleFormats,
} from "./catalog";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { readDocsRelease } from "@site/src/docsRelease";
import { ChipGroup } from "./ChipGroup";
import { PlatformTile } from "./PlatformTile";
import { Arch, Channel, Format, PlatformId } from "./types";
import styles from "./styles.module.css";

/**
 * Return arch string
 * @param arch `Arch` type
 * @returns Arch string
 */
function archLabel(arch: Arch): string {
  return arch === "x86_64" ? "64-bit (x86_64)" : "ARM64 (aarch64)";
}

/**
 * Function to setup download interface
 * @returns `React.JSX.Element` object
 */
export default function DownloadPicker(): React.JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  const release = readDocsRelease(siteConfig.customFields);

  const stableVersion = release.stableVersion;
  const [ channel, setChannel ] = useState<Channel>(release.channel);
  const [ platformId, setPlatformId ] = useState<PlatformId>("windows");
  const [ moreOpen, setMoreOpen ] = useState(false);

  const [ arch, setArch ] = useState<Arch>("x86_64");
  const [ format, setFormat ] = useState<Format | null>(null);

  const platform = getPlatform(platformId)!;
  const selectedIsMore = MORE_PLATFORMS.some((p) => p.id === platformId);

  const activeArch = platform.arches.includes(arch)
    ? arch
    : platform.arches[ 0 ];

  const formats = useMemo(
    () => visibleFormats(platform, channel, activeArch),
    [ platform, channel, activeArch ],
  );

  const activeFormat =
    format && formats.some((f) => f.id === format)
      ? format
      : (formats[ 0 ]?.id ?? null);

  const download =
    activeFormat != null
      ? resolveDownload(platformId, activeArch, activeFormat, channel, stableVersion)
      : null;

  function selectPlatform(id: PlatformId) {
    const next = getPlatform(id);
    if (!next) return;
    setPlatformId(id);

    setArch(next.arches[ 0 ]);
    setFormat(null);

    if (MORE_PLATFORMS.some((p) => p.id === id)) {
      setMoreOpen(true);
    }
  }

  /**
   * Copy SHA256 hash to clipboard
   */
  async function copyChecksum(): Promise<void> {
    if (!download) return;
    try {
      await navigator.clipboard.writeText(download.checksum);
    } catch (err) {
      console.error(`Failed to copy checksum URL: ${err}`);
    }
  }

  return (
    <div className={styles.root}>
      <div className={styles.headerRow}>
        <span className={styles.channelLabel}>Channel</span>
        <button
          type="button"
          className={clsx(
            styles.channelPill,
            channel === "stable" && styles.channelPillActive,
          )}
          aria-pressed={channel === "stable"}
          onClick={() => {
            setChannel("stable");
            setFormat(null);
          }}
        >
          Stable {stableVersion}
        </button>
        <button
          type="button"
          className={clsx(
            styles.channelPill,
            channel === "nightly" && styles.channelPillActive,
          )}
          aria-pressed={channel === "nightly"}
          onClick={() => {
            setChannel("nightly");
            setFormat(null);
          }}
        >
          Nightly
        </button>
      </div>

      <div>
        <div className={styles.sectionTitle}>Platform</div>
        <div className={styles.tileGrid}>
          {PRIMARY_PLATFORMS.map((p) => (
            <PlatformTile
              key={p.id}
              platform={p}
              selected={platformId === p.id}
              onSelect={selectPlatform}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        className={styles.moreToggle}
        aria-expanded={moreOpen}
        onClick={() => setMoreOpen((open) => !open)}
      >
        <span className={styles.moreToggleText}>
          <span className={styles.moreToggleTitle}>More platforms</span>
          <span className={styles.moreToggleHint}>
            FreeBSD, OpenBSD, ESXi, Illumos
            {selectedIsMore ? ` · selected: ${platform.name}` : ""}
          </span>
        </span>
        <span className={styles.moreToggleAction}>
          {moreOpen ? "Hide" : "Show"}
        </span>
      </button>

      {moreOpen ? (
        <div className={styles.moreGrid}>
          {MORE_PLATFORMS.map((p) => (
            <PlatformTile
              key={p.id}
              platform={p}
              selected={platformId === p.id}
              onSelect={selectPlatform}
            />
          ))}
        </div>
      ) : null}

      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <div className={styles.panelTitle}>{platform.name}</div>
          <span className={styles.panelMeta}>
            {channel === "stable" ? stableVersion : "nightly"}
          </span>
        </div>

        {platform.arches.length > 1 ? (
          <ChipGroup
            label="Architecture"
            value={activeArch}
            onChange={(next) => {
              setArch(next);
              setFormat(null);
            }}
            options={platform.arches.map((a) => ({
              value: a,
              label: archLabel(a),
            }))}
          />
        ) : (
          <p className={styles.hint}>Architecture: {archLabel(activeArch)}</p>
        )}

        {formats.length > 0 && activeFormat != null ? (
          <ChipGroup
            label="Format"
            value={activeFormat}
            onChange={setFormat}
            options={formats.map((f) => ({
              value: f.id,
              label: f.label,
            }))}
          />
        ) : null}

        {channel === "nightly" &&
          platform.formats.some((f) => f.stableOnly) ? (
          <p className={styles.hint}>
            Installer packages are stable-only. Nightly ships executables.
          </p>
        ) : null}

        {download ? (
          <>
            <div className={styles.assetBox}>
              <span className={styles.fieldLabel}>Asset</span>
              <pre className={styles.assetCode}>{download.filename}</pre>
              <p className={styles.hint}>
                Checksum:{" "}
                <Link href={download.checksum}>
                  {download.filename}.sha256
                </Link>
              </p>
            </div>

            {platform.note ? (
              <p className={styles.hint}>{platform.note}</p>
            ) : null}

            <div className={styles.actions}>
              <Link
                className="button button--primary"
                href={download.url}
              >
                Download
              </Link>
              <button
                type="button"
                className="button button--secondary"
                onClick={copyChecksum}
              >
                Copy checksum URL
              </button>
              <Link
                className="button button--link"
                href={
                  channel === "nightly" ? NIGHTLY_RELEASE_PAGE : stableReleasePage(stableVersion)
                }
              >
                All assets on GitHub
              </Link>
            </div>
          </>
        ) : (
          <p className={styles.unavailable}>
            No download for this selection yet.
            {platform.note ? ` ${platform.note}` : ""}{" "}
            <Link href={RELEASES_PAGE}>View GitHub Releases</Link>
          </p>
        )}
      </div>
    </div>
  );
}