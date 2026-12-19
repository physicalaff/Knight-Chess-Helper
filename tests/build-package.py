"""Build the actual store/upload artifact, not an archive of the checkout."""
import argparse
import hashlib
import json
from pathlib import Path
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
# This list is the production boundary. Never ship tests, fixtures, old
# content scripts, native helpers, accounts, caches, or repository metadata.
RUNTIME = (
    "manifest.json", "background.js", "review.html", "review-page.js",
    "review-page.css", "review.js", "analysis-core.js",
    "study.js", "uci-worker.js", "vendor/chess.js", "vendor/chess.LICENSE.txt",
    "assets/knight-16.png", "assets/knight-48.png", "assets/knight-128.png",
    "assets/Knight.png", "stockfish/stockfish.js", "stockfish/stockfish.wasm",
    "stockfish/Copying.txt", "stockfish/stockfish-19.0.2-corresponding-source.tar.gz",
    "LICENSE", "THIRD-PARTY-NOTICES.md", "PRIVACY.md",
)

def build(outdir):
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    if any(manifest.get(key) for key in ("permissions", "host_permissions", "content_scripts",
                                         "externally_connectable", "web_accessible_resources",
                                         "optional_permissions", "optional_host_permissions")):
        raise ValueError("Unexpected permission or website entry point")
    outdir.mkdir(parents=True, exist_ok=True)
    output = outdir / f"Knight-Chess-Helper-{version}.zip"
    with tempfile.NamedTemporaryFile(dir=outdir, suffix=".zip", delete=False) as t:
        temp = Path(t.name)
    try:
        with zipfile.ZipFile(temp, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for name in sorted(RUNTIME):
                f = ROOT / name
                if f.is_symlink() or not f.is_file():
                    raise ValueError(f"Bad runtime input: {name}")
                entry = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, f.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        with zipfile.ZipFile(temp) as archive:
            assert archive.testzip() is None
            assert set(archive.namelist()) == set(RUNTIME)
            assert json.loads(archive.read("manifest.json")) == manifest
        temp.replace(output)
    finally:
        temp.unlink(missing_ok=True)
    digest = hashlib.sha256(output.read_bytes()).hexdigest()
    output.with_suffix(".zip.sha256").write_text(f"{digest}  {output.name}\n", encoding="ascii")
    print(f"{output.name}: {len(RUNTIME)} files; {output.stat().st_size} bytes; verified\nSHA256: {digest}")
    return output

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT.parent / "release-assets")
    build(parser.parse_args().out)
