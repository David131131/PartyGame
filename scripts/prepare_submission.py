#!/usr/bin/env python3
"""Build a portable, allowlisted PartyGame source ZIP and submission materials."""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DESCRIPTION = (
    'PartyGame is a pixel-art slime party arcade for 2–8 players. Join by room code '
    'and compete in eight online mini-games: survival, color matching, coin delivery, '
    'laser jumping, racing, sumo and obstacle courses. Round placement earns points; '
    'the highest total wins. No login or install needed. Built with ChatGPT and Codex, '
    'I learned to refine real-time sync, controls and fair tie scoring through '
    'playtesting. Looping video guides help newcomers. Next: more maps and playtesting.'
)
URL = 'https://partygame-slime-arcade.amplepika131.chatgpt.site'
ROOT_FILES = [
    'README.md', 'HANDOFF.md', 'LOCAL_SETUP.md', 'DEPLOY.md', 'DESIGN.md',
    'HANDSHAKE_SUBMISSION.md', 'BRIEFING_FOR_CODEX.md', 'BRIEFING_HOTPOTATO_MAP.md',
    'BRIEFING_COINDASH.md', 'server.js', 'lobbySync.js', 'realtimeSync.js',
    'introMediaServer.js', 'introductionGate.js', 'package.json', 'package-lock.json',
    'render.yaml', 'Dockerfile', '.dockerignore', '.gitignore', 'replit.nix',
]
FOLDERS = ['public', 'scripts', 'test', 'testSupport', 'Models', 'docs']
SECRET_PATTERNS = {
    'GitHub token': re.compile(r'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b'),
    'AWS access key': re.compile(r'\b(?:AKIA|ASIA)[A-Z0-9]{16}\b'),
    'private key': re.compile(r'-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----'),
    'credential in URL': re.compile(r'https?://[^\s/@]+:[^\s/@]+@[^\s/]+'),
}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    result = subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True)
    return result.stdout.strip() if result.returncode == 0 else None


def source_files():
    paths = [ROOT / name for name in ROOT_FILES]
    for folder in FOLDERS:
        paths.extend(p for p in (ROOT / folder).rglob('*') if p.is_file())
    selected = []
    for p in sorted(set(paths)):
        relative = p.relative_to(ROOT)
        if p.is_symlink():
            raise SystemExit('Source package does not accept symlinks: ' + str(relative))
        if not p.is_file():
            raise SystemExit('Required source file is missing: ' + str(relative))
        if any(part in {'.git', 'node_modules', '__pycache__', '.DS_Store'} for part in relative.parts):
            continue
        if p.name.startswith('.env') or p.suffix in {'.pyc', '.log', '.pem', '.key', '.p12'}:
            continue
        if p.suffix in {'.js', '.mjs', '.json', '.md', '.html', '.css', '.py', '.yaml', '.txt'}:
            text = p.read_text(encoding='utf-8')
            for kind, pattern in SECRET_PATTERNS.items():
                match = pattern.search(text)
                if match:
                    line = text.count('\n', 0, match.start()) + 1
                    raise SystemExit(f'Package blocked: possible {kind} in {relative}:{line}; value withheld.')
        selected.append(p)
    return selected


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-directory', type=Path, default=ROOT / 'release/PartyGame-submission-2026-10-30')
    options = parser.parse_args()
    output = options.output_directory.resolve()
    if output == ROOT or ROOT in output.parents and not output.is_relative_to(ROOT / 'release'):
        raise SystemExit('Choose a release subfolder or an external output directory.')
    assert len(DESCRIPTION) == 478
    subprocess.run(['node', 'scripts/check-project-files.mjs'], cwd=ROOT, check=True)
    catalog = json.loads((ROOT / 'docs/game-files.json').read_text())
    files = source_files()
    output.mkdir(parents=True, exist_ok=True)
    inventory = []
    archive = output / 'PartyGame-source.zip'
    with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for p in files:
            data = p.read_bytes()
            relative = p.relative_to(ROOT).as_posix()
            inventory.append({'path': relative, 'bytes': len(data), 'sha256': sha256(data)})
            info = zipfile.ZipInfo('PartyGame/' + relative, (2026, 10, 30, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = (0o100644 << 16)
            z.writestr(info, data)
    with zipfile.ZipFile(archive) as z:
        bad = z.testzip()
        if bad:
            raise SystemExit('ZIP integrity failed: ' + bad)
    cover = ROOT / 'artifacts/coin-dash-party-ui-desktop.png'
    deliverables = [archive]
    cover_name = None
    if cover.is_file():
        signature = cover.read_bytes()[:8]
        extension = 'png' if signature == b'\x89PNG\r\n\x1a\n' else 'jpg' if signature[:3] == b'\xff\xd8\xff' else None
        if not extension:
            raise SystemExit('Cover is not a recognized PNG or JPEG image.')
        cover_name = 'project-cover.' + extension
        shutil.copy2(cover, output / cover_name)
        deliverables.append(output / cover_name)
    (output / 'description.txt').write_text(DESCRIPTION + '\n', encoding='utf-8')
    (output / 'project-url.txt').write_text(URL + '\n')
    index = '# PartyGame source file index\n\nPaths are relative to the PartyGame folder inside PartyGame-source.zip.\n'
    for game in catalog['games']:
        index += '\n## ' + game['name'] + '\n\n'
        for name in [game['engine'], game['renderer'], *game['code'], *game['assets'], *game['tests']]:
            index += '- `' + name + '`\n'
    index += '\nShared file guides: docs/FILE_INDEX.md and docs/game-files.json in the ZIP.\n'
    (output / 'FILE_INDEX.md').write_text(index)
    (output / 'SUBMIT.md').write_text(
        '# PartyGame — ready-to-review materials\n\n'
        'Play: ' + URL + '\n\nTitle: PartyGame\n\n'
        'Paste description.txt and use ' + (cover_name or 'your gameplay cover') + ' in the Handshake mission submission form. '
        'The playable URL is the actual project entry; the source ZIP is a handoff/backup.\n\n'
        'Deadline: 2026-10-30 23:59 Pacific / 2026-10-31 02:59 New York. '
        'The user completes the final Publish/contest entry manually and verifies the confirmation screen.\n\n'
        'Run source: extract PartyGame-source.zip, enter PartyGame, run npm ci then npm start '
        '(Node.js 22+, production tested on 24). Open http://localhost:4173/. '
        'Checks: npm run check:files; npm test. Detailed controls and eight game guides are in docs/games/.\n\n'
        'Excluded: Git metadata/credentials, environment files, installed dependencies, local QA captures/logs, '
        'raw reference art and the original personal video. Runtime assets and original font licenses are included.\n'
    )
    deliverables.extend(output / name for name in ['description.txt', 'project-url.txt', 'FILE_INDEX.md', 'SUBMIT.md'])
    manifest = {
        'created_utc': datetime.now(timezone.utc).isoformat(), 'source_commit': git('rev-parse', 'HEAD'),
        'working_tree_dirty': bool(git('status', '--porcelain')), 'game_ids': [g['id'] for g in catalog['games']],
        'source_file_count': len(inventory), 'source_files': inventory,
        'deliverables': [{'path': p.name, 'bytes': p.stat().st_size, 'sha256': sha256(p.read_bytes())} for p in deliverables],
        'cover_included': cover.is_file(), 'cover_file': cover_name, 'file_reference_check': 'passed',
        'verification_record': 'PartyGame/docs/VERIFICATION.md',
        'handshake_publication': 'Manual; not performed or verified by this packaging tool',
    }
    (output / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    deliverables.append(output / 'manifest.json')
    (output / 'SHA256SUMS.txt').write_text(''.join(sha256(p.read_bytes()) + '  ' + p.name + '\n' for p in sorted(deliverables)))
    print(json.dumps({'output': str(output), 'source_files': len(inventory), 'zip_bytes': archive.stat().st_size,
                      'games': len(catalog['games']), 'cover_included': cover.is_file()}, indent=2))


if __name__ == '__main__':
    main()
