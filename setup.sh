#!/usr/bin/env bash
set -euo pipefail

PDFJS_VERSION="3.11.174"
LIB_DIR="$(cd "$(dirname "$0")" && pwd)/lib"

echo "╔═══════════════════════════════════════╗"
echo "║   PDF Q&A — Setup                     ║"
echo "╚═══════════════════════════════════════╝"
echo ""
echo "Downloading pdf.js v${PDFJS_VERSION} into ${LIB_DIR}/ ..."

mkdir -p "$LIB_DIR"

BASE_URL="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}"

echo "  → pdf.min.js ..."
curl -sL "${BASE_URL}/pdf.min.js"        -o "${LIB_DIR}/pdf.min.js"

echo "  → pdf.worker.min.js ..."
curl -sL "${BASE_URL}/pdf.worker.min.js" -o "${LIB_DIR}/pdf.worker.min.js"

echo ""
echo "✓ Done! pdf.js files saved to lib/"
echo ""
echo "Next steps:"
echo "  1. Open chrome://extensions in your browser"
echo "  2. Enable 'Developer mode' (top-right toggle)"
echo "  3. Click 'Load unpacked' and select this folder"
echo "  4. Click the extension icon on a PDF page"
echo "  5. Go to Settings to configure your AI provider"
