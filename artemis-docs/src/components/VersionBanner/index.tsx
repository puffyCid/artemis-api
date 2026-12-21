import React from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { readDocsRelease } from "@site/src/docsRelease";
import styles from "./styles.module.css";

/**
 * Show a banner on nightly docs so readers can jump back to stable
 */
export default function VersionBanner(): React.JSX.Element | null {
    const { siteConfig } = useDocusaurusContext();
    const release = readDocsRelease(siteConfig.customFields);

    if (release.channel !== "nightly") {
        return null;
    }

    return (
        <div className={styles.banner} role="status">
            This page documents the nightly version of Artemis.
            {" "}
            <a href="https://puffycid.github.io/artemis-api/">
                View the latest stable docs ({release.stableVersion})
            </a>
        </div>
    );
}