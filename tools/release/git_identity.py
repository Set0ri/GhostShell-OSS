"""Check raw Git identities without printing names, addresses or commit messages."""

import re
import subprocess
import sys
from pathlib import Path

# Only the identity fields of these already published objects are historical.
# Their messages, patches, descendants and newly written merges stay in scope.
HISTORICAL = {
    "b28bb1ca701acd3c4de67cf019fdaa68fecfbee1",  # public merge of #6
}
NOREPLY = re.compile(r"[\w.+\[\]-]+@users\.noreply\.github\.com", re.ASCII | re.I)
EMAIL = re.compile(r"[\w.+%\[\]-]+@[\w.-]+\.[a-z]{2,}", re.I)


def redact(text):
    return EMAIL.sub("[redacted]", text)


def audit(root, allowed_names=None):
    """Return safe diagnostics and historical object IDs, even for merge parents."""
    try:
        records = subprocess.run(
            ["git", "--no-replace-objects", "log", "-z", "--no-show-signature",
             "--format=%H%x00%an%x00%ae%x00%cn%x00%ce%x00%B", "HEAD"],
            cwd=root, capture_output=True, timeout=30, check=True,
        ).stdout.decode("utf-8", "replace").split("\0")
    except (OSError, subprocess.SubprocessError):
        return [("PII-GIT-READ", "Cannot inspect Git metadata")], []
    if records.pop() != "" or not records or len(records) % 6:
        return [("PII-GIT-READ", "Invalid Git metadata")], []

    issues, historical = [], []
    for i in range(0, len(records), 6):
        oid, author, email, committer, contact, message = records[i:i + 6]
        label = f"Commit {oid[:12]}"
        if oid in HISTORICAL:
            historical.append(oid)
        else:
            for role, name, address in (("author", author, email), ("committer", committer, contact)):
                if allowed_names is not None and name not in allowed_names:
                    issues.append(("PII-GIT-ACTOR", f"{label} has an unapproved {role}"))
                if EMAIL.search(name) or not NOREPLY.fullmatch(address):
                    issues.append(("PII-GIT-EMAIL", f"{label} needs a GitHub noreply {role}"))
        if any(not NOREPLY.fullmatch(addr) for addr in EMAIL.findall(message)):
            issues.append(("PII-GIT-MESSAGE", f"{label} contains an email in its message"))
    return issues, historical


if __name__ == "__main__":
    problems, known = audit(Path.cwd())
    for oid in known:
        print(f"Historical identity retained in {oid[:12]} (address withheld)")
    for code, description in problems:
        print(f"{code} {description}")
    sys.exit(int(bool(problems)))
