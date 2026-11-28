"""Package current tracked sources plus tests/docs; omit VCS and local settings."""
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
version = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))['version']
output = root.parent / 'release-assets' / f'Knight-Chess-Helper-{version}.zip'
output.parent.mkdir(exist_ok=True)
listed = subprocess.check_output(
    ['git', 'ls-files', '-co', '--exclude-standard', '-z'], cwd=root
).decode('utf-8').split('\0')
files = sorted({name for name in listed if name and (root / name).is_file()
                and not name.startswith('native-host/')})
assert not any(name.startswith('assets/') and name.lower().endswith(('.mp3', '.gif')) for name in files)
assert not any(name == 'native-engines.js' for name in files)
with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for name in files:
        # Fixed UTC metadata avoids exposing filesystem times or local timezone.
        entry = zipfile.ZipInfo(f'Knight-Chess-Helper/{name}', date_time=(2026, 1, 1, 0, 0, 0))
        entry.compress_type = zipfile.ZIP_DEFLATED
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, (root / name).read_bytes())
with zipfile.ZipFile(output) as archive:
    assert archive.testzip() is None
    manifest = json.loads(archive.read('Knight-Chess-Helper/manifest.json'))
    assert manifest['version'] == version
    assert 'nativeMessaging' not in manifest['permissions']
digest = hashlib.sha256(output.read_bytes()).hexdigest()
output.with_suffix('.zip.sha256').write_text(f'{digest}  {output.name}\n', encoding='ascii')
print(f'{output.name}: {len(files)} files; {output.stat().st_size} bytes; verified')
print(f'SHA256: {digest}')
