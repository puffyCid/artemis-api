// @ts-check
// Note: type annotations allow type checking and IDEs autocompletion

const { themes } = require("prism-react-renderer");
const lightTheme = themes.github;
const darkTheme = themes.dracula;

const fs = require("fs");
const path = require("path");
const versionsPath = path.join(__dirname, "docs-versions.json");
const versionsFile = JSON.parse(fs.readFileSync(versionsPath, "utf8"));


const channel = process.env.DOCS_CHANNEL === "stable" ? "stable" : "nightly";
const stableVersion = process.env.DOCS_STABLE_VERSION || versionsFile.latest || "v0.20.0";
const version = process.env.DOCS_VERSION || (channel === "stable" ? stableVersion : "nightly");
const versions = Array.isArray(versionsFile.versions) ? versionsFile.versions : [];
const baseUrl = process.env.DOCS_BASE_URL || "/artemis-api";
const editRef = channel === "stable" ? version : "main";

const siteRoot = "https://puffycid.github.io/artemis-api";
const versionItems = [
  {
    href: `${siteRoot}/`,
    label: `Latest stable (${stableVersion})`,
  },
  {
    href: `${siteRoot}/nightly/`,
    label: "Nightly",
  },
  ...versions.map((/** @type {string} */ entry) => ({
    href: `${siteRoot}/${entry}/`,
    label: entry,
  })),
];

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: "Artemis",
  tagline: "A cross platform digital forensic parser!",
  favicon: "img/cat_pose.ico",

  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: "warn"
    }
  },
  themes: ["@docusaurus/theme-mermaid"],

  // Set the production url of your site here
  url: "https://puffycid.github.io",
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl,
  customFields: {
    channel,
    version,
    stableVersion,
    versions
  },

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: "puffyCid", // Usually your GitHub org/user name.
  projectName: "artemis-api", // Usually your repo name.
  trailingSlash: false,

  onBrokenLinks: "throw",

  // Even if you don't use internalization, you can use this field to set useful
  // metadata like html lang. For example, if your site is Chinese, you may want
  // to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },

  presets: [
    [
      "classic",
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: require.resolve("./sidebars.js"),
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl:
            `https://github.com/puffyCid/artemis-api/tree/${editRef}/artemis-docs/`,
          showLastUpdateTime: true,
          showLastUpdateAuthor: true,
        },
        theme: {
          customCss: require.resolve("./src/css/custom.css"),
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      // Replace with your project's social card
      image: "img/docusaurus-social-card.jpg",
      navbar: {
        title: "Artemis",
        logo: {
          alt: "My Site Logo",
          src: "img/cat_investigator.png",
        },
        items: [
          {
            to: "/downloads",
            label: "Downloads",
            position: "left",
          },
          {
            type: "docSidebar",
            sidebarId: "artemisStart",
            position: "left",
            label: "Getting Started",
          },
          {
            type: "docSidebar",
            sidebarId: "artemisArtifacts",
            position: "left",
            label: "Artifacts",
          },
          {
            type: "docSidebar",
            sidebarId: "artemisAPI",
            position: "left",
            label: "API",
          },
          {
            type: "docSidebar",
            sidebarId: "artemisContributing",
            position: "left",
            label: "Contributing",
          },
          {
            type: "dropdown",
            label: channel === "nightly" ? "Nightly" : version,
            position: "right",
            items: versionItems,
          },
          {
            href: "https://github.com/puffyCid/artemis",
            label: "GitHub",
            position: "right",
          },
        ],
      },
      footer: {
        style: "dark",
        links: [
          {
            title: "Docs",
            items: [
              {
                label: "Tutorial",
                to: "/docs/Intro",
              },
              {
                label: "Downloads",
                to: "/downloads",
              },
            ],
          },
          {
            title: "More",
            items: [
              {
                label: "GitHub",
                href: "https://github.com/puffyCid/artemis",
              },
            ],
          },
        ],
        copyright: `MIT Copyright © ${new Date().getFullYear()
          } puffyCid. Built with Docusaurus.`,
      },
      prism: {
        theme: lightTheme,
        darkTheme: darkTheme,
      },
      docs: {
        sidebar: {
          hideable: true,
          autoCollapseCategories: true,
        },
      },
    }),
};

module.exports = config;
