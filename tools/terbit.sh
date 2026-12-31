#!/usr/bin/env bash
# Terbitkan commit terakhir ke repo publik: tanpa riwayat lokal, email pribadi, gambar referensi, dan berkas PROMPT.
# Pakai: bash tools/terbit.sh "pesan" [--push]
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# Nama akun di alamat membuat Git langsung memakai akun pemilik repo, tanpa jendela pilih akun.
URL=https://main-saudagar@github.com/main-saudagar/saudagar.git
[ -z "$(git status --porcelain)" ] || { echo "Commit dulu semua perubahan."; exit 1; }
export GIT_AUTHOR_NAME=main-saudagar GIT_AUTHOR_EMAIL=374279900+main-saudagar@users.noreply.github.com
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
if git fetch -q "$URL" main 2>/dev/null; then parent=(-p "$(git rev-parse FETCH_HEAD)"); else parent=(); fi
index=$(mktemp -u); trap 'rm -f "$index"' EXIT
GIT_INDEX_FILE=$index git read-tree HEAD
GIT_INDEX_FILE=$index git rm -r -q --cached --ignore-unmatch referensi 'PROMPT-*.md'
tree=$(GIT_INDEX_FILE=$index git write-tree)
commit=$(git commit-tree "$tree" "${parent[@]}" -m "$1")
git update-ref refs/heads/publik "$commit"
echo "publik: $commit"
if [ "${2:-}" = --push ]; then git push "$URL" publik:main; fi
