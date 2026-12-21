import React from "react";
import Link from "@docusaurus/Link";
import Layout from "@theme/Layout";
import DownloadPicker from "@site/src/components/DownloadPicker";
import styles from "./downloads.module.css";

export default function DownloadPage(): React.JSX.Element {
  return (
    <Layout
      title="Downloads"
      description="Download the latest Artemis stable or nightly release for Windows, macOS, Linux, and more."
    >
      <main className={styles.main}>
        <div className="container">
          <header className={styles.header}>
            <h1 className={styles.title}>Download Artemis</h1>
            <p className={styles.lead}>
              Select a preferred installation method. Both packages and binary files are available.
            </p>
          </header>

          <DownloadPicker />

          <p className={styles.footerNote}>
            Package verification, signing keys, and supported systems are
            covered in the{" "}
            <Link to="/docs/Intro/installation">Installation</Link> guide.
          </p>
        </div>
      </main>
    </Layout>
  );
}