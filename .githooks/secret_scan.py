#!/usr/bin/env python3
"""Pre-commit secret scan (same file in web, api, hub and marketing: .githooks/secret_scan.py).

Blocks a commit that stages a secret-looking file (.env, service-account / firebase-adminsdk
JSON, private keys, keystores) or adds a key-shaped string. Never prints a matched value:
only the path, the line number and the rule.

  python .githooks/secret_scan.py              scan the staged changes (the pre-commit hook)
  python .githooks/secret_scan.py --untracked  scan untracked, not-ignored files (audit)
  python .githooks/secret_scan.py --self-test

Install once per clone: git config core.hooksPath .githooks
A false positive on one line: append the marker  secret-scan: allow  to that line.
Stdlib only.
"""
from __future__ import annotations

import fnmatch
import os
import re
import subprocess
import sys

ALLOW_MARKER = "secret-scan: allow"
MAX_BYTES = 3_000_000

# Path globs (matched against the basename, case-insensitive).
BLOCKED_NAMES = [
    ".env", ".env.*", "*.env",
    "*firebase-adminsdk*.json", "*service-account*.json", "*serviceaccount*.json", "client_secret*.json",
    "credentials.json", "*.pem", "*.key", "*.p12", "*.pfx", "*.jks", "*.keystore", "id_rsa*", "id_ed25519*",
    ".npmrc", ".pypirc", ".netrc",
]
ALLOWED_NAMES = [".env.example", ".env.sample", ".env.template", "*.pub"]
# Google Cloud key files are named <project-id>-<12 hex>.json (e.g. myproj-311ed-0123456789ab.json).
GCP_KEY_NAME = re.compile(r"^[a-z][a-z0-9-]{4,}-[0-9a-f]{12}\.json$", re.I)

# Key-shaped strings, built from parts so this file does not flag itself.
KEY_PATTERNS = [
    ("openai-style key", r"(?<![A-Za-z0-9_-])s" + r"k-(?:proj-|or-v1-|ant-)?[A-Za-z0-9_-]{20,}"),
    ("stripe key", r"(?:s" + r"k|r" + r"k)_(?:live|test)_[A-Za-z0-9]{10,}"),
    ("stripe webhook secret", "wh" + r"sec_[A-Za-z0-9]{10,}"),
    ("aws access key", "AK" + r"IA[0-9A-Z]{16}"),
    ("github token", r"(?:gh[pousr]_[A-Za-z0-9]{30,}|github" + r"_pat_[A-Za-z0-9_]{20,})"),
    ("google api key", "AI" + r"za[0-9A-Za-z_-]{35}"),
    ("slack token", "xo" + r"x[abprs]-[A-Za-z0-9-]{10,}"),
    ("private key block", r"-----BEGIN [A-Z ]*PRIVATE" + r" KEY-----"),
    ("service account json", r'"type"\s*:\s*"service' + r'_account"'),
    ("credentialed connection string",
     r"(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|amqp)://[^\s\"'/:@<>{}]+:[^\s\"'@<>{}]{3,}@"),
    ("hardcoded secret assignment",
     r"(?i)\b(?:api[_-]?key|secret[_-]?key|client[_-]?secret|auth[_-]?token|access[_-]?token|password|passwd)"
     r"\b[\"']?\s*[:=]\s*[\"'](?=[^\"'\s]*\d)(?=[^\"'\s]*[A-Za-z])[^\"'\s<>{}$%]{20,}[\"']"),
]
KEY_RES = [(label, re.compile(src)) for label, src in KEY_PATTERNS]
# Obvious placeholders inside an assignment are fine.
PLACEHOLDER = re.compile(r"(?i)(x{6,}|your[_-]|example|placeholder|dummy|fake|changeme|redacted|<[^>]+>|\.\.\.)")


def blocked_name(path: str) -> str | None:
    base = os.path.basename(path.replace("\\", "/")).lower()
    if any(fnmatch.fnmatch(base, g) for g in ALLOWED_NAMES):
        return None
    for g in BLOCKED_NAMES:
        if fnmatch.fnmatch(base, g):
            return f"secret-looking file name ({g})"
    if GCP_KEY_NAME.match(base):
        return "secret-looking file name (cloud service-account key)"
    return None


def scan_lines(path: str, lines) -> list[tuple[str, int, str]]:
    out = []
    for lineno, line in lines:
        if ALLOW_MARKER in line:
            continue
        for label, rx in KEY_RES:
            m = rx.search(line)
            if not m:
                continue
            if label == "hardcoded secret assignment" and PLACEHOLDER.search(m.group(0)):
                continue
            out.append((path, lineno, label))
    return out


def git(*args: str) -> str:
    return subprocess.run(["git", *args], capture_output=True, check=True).stdout.decode("utf-8", "replace")


def staged_findings() -> list[tuple[str, int, str]]:
    findings = []
    names = [p for p in git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").split("\0") if p]
    for p in names:
        why = blocked_name(p)
        if why:
            findings.append((p, 0, why))
    # Only the added lines of the staged diff.
    diff = git("diff", "--cached", "--no-color", "--unified=0", "--diff-filter=ACMR", "--no-ext-diff")
    path, lineno, added = None, 0, []
    for line in diff.splitlines():
        if line.startswith("+++ "):
            path = line[6:] if line.startswith("+++ b/") else None
        elif line.startswith("@@"):
            m = re.search(r"\+(\d+)", line)
            lineno = int(m.group(1)) if m else 0
        elif line.startswith("+") and path:
            added.append((path, lineno, line[1:]))
            lineno += 1
    by_path: dict[str, list] = {}
    for p, n, text in added:
        by_path.setdefault(p, []).append((n, text))
    for p, lines in by_path.items():
        findings.extend(scan_lines(p, lines))
    return findings


def file_findings(paths) -> list[tuple[str, int, str]]:
    findings = []
    for p in paths:
        why = blocked_name(p)
        if why:
            findings.append((p, 0, why))
            continue
        try:
            if os.path.getsize(p) > MAX_BYTES:
                continue
            with open(p, "rb") as fh:
                data = fh.read()
        except OSError:
            continue
        if b"\0" in data[:8000]:
            continue
        text = data.decode("utf-8", "replace")
        findings.extend(scan_lines(p, enumerate(text.splitlines(), 1)))
    return findings


def report(findings, what: str) -> int:
    if not findings:
        return 0
    print(f"secret_scan: {len(findings)} finding(s) in {what} (values not shown):", file=sys.stderr)
    for p, n, rule in findings:
        print(f"  {p}{':' + str(n) if n else ''}: {rule}", file=sys.stderr)
    print("Unstage it (git reset HEAD <file>) and add it to .gitignore, or mark a false positive with "
          f"'{ALLOW_MARKER}' on that line.", file=sys.stderr)
    return 1


def self_test() -> int:
    k = "s" + "k-" + "Ab1" * 10
    cases = [
        (blocked_name("notebooks/myproj-adminsdk.json") is None, "plain json allowed"),
        (blocked_name("notebooks/x-firebase-adminsdk-ab12c-0123456789.json") is not None, "adminsdk blocked"),
        (blocked_name("notebooks/someproj-311ed-0123456789ab.json") is not None, "gcp key name blocked"),
        (blocked_name("web/.env") is not None, ".env blocked"),
        (blocked_name(".env.example") is None, ".env.example allowed"),
        (bool(scan_lines("a.py", [(1, f'OPENAI = "{k}"')])), "openai key found"),
        (not scan_lines("a.py", [(1, f'OPENAI = "{k}"  # {ALLOW_MARKER}')]), "allow marker"),
        (bool(scan_lines("a.py", [(1, 'api_key = "a1b2c3d4e5f6a7b8c9d0e1f2"')])), "assignment found"),  # secret-scan: allow
        (not scan_lines("a.py", [(1, 'api_key = "your_api_key_here_123456789"')]), "placeholder skipped"),
        (not scan_lines("a.py", [(1, 'api_key = os.environ["NOTIFLOW_API_KEY"]')]), "env lookup fine"),
        (bool(scan_lines("a.md", [(1, "mongodb+srv://user:pw1234@cluster0.x.net/db")])), "mongo uri found"),  # secret-scan: allow
        (not scan_lines("a.md", [(1, "mongodb+srv://<user>:<password>@cluster0.x.net/db")]), "mongo template fine"),
    ]
    bad = [name for ok, name in cases if not ok]
    for ok, name in cases:
        print(f"{'ok  ' if ok else 'FAIL'} {name}")
    return 1 if bad else 0


def main(argv: list[str]) -> int:
    if "--self-test" in argv:
        return self_test()
    if "--untracked" in argv:
        paths = [p for p in git("ls-files", "--others", "--exclude-standard", "-z").split("\0") if p]
        return report(file_findings(paths), "untracked files")
    return report(staged_findings(), "staged changes")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
