#!/usr/bin/env bash
# Publish a Docusaurus build to gh-pages.
# Usage: publish-docs.sh <publish_dir> [destination_dir]
# destination_dir empty     => replace the stable site root
# destination_dir nightly   => replace only gh-pages/nightly/
# destination_dir vX.Y.Z    => replace only gh-pages/vX.Y.Z/

set -euo pipefail

publish_dir=${1:?publish dir is required}
dest=${2:-}

if [[ ! -d "${publish_dir}" ]]; then
  echo "Publish dir does not exist: ${publish_dir}" >&2
  exit 1
fi

if [[ -z "${GITHUB_TOKEN:-}" || -z "${GITHUB_REPOSITORY:-}" ]]; then
  echo "GITHUB_TOKEN and GITHUB_REPOSITORY must be set" >&2
  exit 1
fi

workdir=$(mktemp -d)
trap 'rm -rf "${workdir}"' EXIT

remote="https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"

if ! remote_heads=$(git ls-remote --heads "${remote}" gh-pages); then
  echo "Failed to look up the gh-pages branch" >&2
  exit 1
fi

if [[ -n "${remote_heads}" ]]; then
  git clone --depth 1 --branch gh-pages "${remote}" "${workdir}"
else
  git clone --depth 1 "${remote}" "${workdir}"
  git -C "${workdir}" checkout --orphan gh-pages
  git -C "${workdir}" rm -rf . >/dev/null 2>&1 || true
fi

if [[ -n "${dest}" ]]; then
  rm -rf "${workdir:?}/${dest}"
  mkdir -p "${workdir}/${dest}"
  cp -a "${publish_dir}/." "${workdir}/${dest}/"
else
  find "${workdir}" -mindepth 1 -maxdepth 1 \
    ! -name .git \
    ! -name nightly \
    ! -name 'v*' \
    -exec rm -rf {} +
  cp -a "${publish_dir}/." "${workdir}/"
fi

touch "${workdir}/.nojekyll"

git -C "${workdir}" add -A
if git -C "${workdir}" diff --cached --quiet; then
  echo "No Pages changes to publish"
  exit 0
fi

git -C "${workdir}" \
  -c user.name="github-actions[bot]" \
  -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
  commit -m "Publish docs${dest:+ (${dest})}"
git -C "${workdir}" push "${remote}" HEAD:gh-pages