#!/usr/bin/env python3
"""
Owner Admin Role Toggle / Audit Script for speakolanguages.com

Safety Guarantees:
- Default mode is DRY-RUN: prints exact SQL + appends an entry to scripts/admin_role_audit.jsonl
  without touching production D1.
- Production execution ONLY happens when BOTH `--apply` AND `--confirm-production` are supplied
  alongside a `CLOUDFLARE_API_TOKEN` environment variable.
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import secrets
import sys
import urllib.error
import urllib.request
from pathlib import Path

ACCOUNT_ID = "52ad2a4da0535b330aec44d258d3cd11"
DATABASE_ID = "382bd686-7ed2-43e4-909c-9f335458577f"
DEFAULT_TARGET_EMAIL = "lastpiyah@gmail.com"
REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_AUDIT_FILE = REPO_ROOT / "scripts" / "admin_role_audit.jsonl"


def utc_now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def append_local_audit(audit_path: Path, entry: dict) -> None:
    audit_path.parent.mkdir(parents=True, exist_ok=True)
    with audit_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(entry, ensure_ascii=False) + "\n")


def d1_query(token: str, sql: str, params: list) -> dict:
    url = f"https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/d1/database/{DATABASE_ID}/query"
    payload = json.dumps({"sql": sql, "params": params}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Cloudflare D1 API HTTP {exc.code}: {err_body}") from exc
    if not body.get("success"):
        raise RuntimeError(f"Cloudflare D1 API returned errors: {body.get('errors')}")
    return body


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Safely inspect or apply admin role changes in production D1 with audit logging (dry-run by default)."
    )
    parser.add_argument("--email", default=DEFAULT_TARGET_EMAIL, help=f"Target account email (default: {DEFAULT_TARGET_EMAIL})")
    parser.add_argument("--role", choices=["admin", "student"], default="admin", help="Target role to set (default: admin)")
    parser.add_argument("--reason", default="Owner role update requested via CLI script", help="Reason recorded in audit trail")
    parser.add_argument("--actor-email", default="admin@speakolanguages.com", help="Actor email recorded in audit trail")
    parser.add_argument("--apply", action="store_true", help="Required with --confirm-production to modify production D1")
    parser.add_argument("--confirm-production", action="store_true", help="Explicit confirmation flag to apply changes to live D1")
    parser.add_argument("--yes", action="store_true", help="Skip interactive confirmation prompt when --apply --confirm-production are set")
    parser.add_argument("--audit-file", default=str(DEFAULT_AUDIT_FILE), help="Path to local JSONL audit log")

    args = parser.parse_args(argv)
    target_email = args.email.strip().lower()
    target_role = args.role
    next_post_perm = "auto" if target_role == "admin" else "approval"
    ts = utc_now_iso()
    audit_id = f"aud-{secrets.token_hex(6)}"
    audit_path = Path(args.audit_file)

    is_apply = bool(args.apply and args.confirm_production)
    if args.apply and not args.confirm_production:
        print("Refusing to modify production: --apply requires --confirm-production.", file=sys.stderr)
        return 2

    sql_update_user = (
        "UPDATE users SET role = ?, post_permission = ?, updated_at = ? WHERE lower(email) = ?;"
    )
    sql_clear_sessions = (
        "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE lower(email) = ?);"
    )
    sql_insert_audit = (
        "INSERT INTO audit_logs (id, action, actor_id, actor_email, target_id, target_email, previous_value, new_value, metadata_json, created_at) "
        "VALUES (?, 'user_role_changed', 'cli-owner-script', ?, ?, ?, ?, ?, ?, ?);"
    )

    if not is_apply:
        print("=== DRY-RUN MODE (NO PRODUCTION CHANGES APPLIED) ===")
        print(f"Target Email      : {target_email}")
        print(f"Proposed New Role : {target_role} (post_permission={next_post_perm})")
        print(f"Reason            : {args.reason}")
        print("\nPlanned D1 SQL statements:")
        print(f"  1) {sql_update_user}")
        print(f"     params = [{target_role!r}, {next_post_perm!r}, {ts!r}, {target_email!r}]")
        print(f"  2) {sql_clear_sessions}")
        print(f"     params = [{target_email!r}]")
        print(f"  3) {sql_insert_audit}")
        print(f"     params = [{audit_id!r}, {args.actor_email!r}, '<resolved_user_id>', {target_email!r}, '<current_role>', {target_role!r}, ...]")
        print("\nTo apply manually when ready:")
        print(
            f"  CLOUDFLARE_API_TOKEN=<token> python3 scripts/toggle_admin_role.py "
            f"--email {target_email} --role {target_role} --apply --confirm-production"
        )
        append_local_audit(
            audit_path,
            {
                "audit_id": audit_id,
                "mode": "dry_run",
                "target_email": target_email,
                "proposed_role": target_role,
                "actor_email": args.actor_email,
                "reason": args.reason,
                "timestamp": ts,
            },
        )
        print(f"\nLogged dry-run audit entry to {audit_path}")
        return 0

    cf_token = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
    if not cf_token:
        print("Missing CLOUDFLARE_API_TOKEN environment variable for --apply.", file=sys.stderr)
        return 2

    if not args.yes:
        confirm = input(f"Type 'CONFIRM {target_role.upper()} {target_email}' to update production D1: ").strip()
        if confirm != f"CONFIRM {target_role.upper()} {target_email}":
            print("Aborted by user confirmation check.", file=sys.stderr)
            return 1

    lookup = d1_query(
        cf_token,
        "SELECT id, name, email, role FROM users WHERE lower(email) = ? AND is_deleted = 0 LIMIT 1;",
        [target_email],
    )
    rows = (lookup.get("result") or [{}])[0].get("results") or []
    if not rows:
        print(f"Account not found or deleted in D1: {target_email}", file=sys.stderr)
        return 1

    user = rows[0]
    prev_role = user.get("role", "student")
    user_id = user.get("id", "")

    d1_query(cf_token, sql_update_user, [target_role, next_post_perm, ts, target_email])
    d1_query(cf_token, sql_clear_sessions, [target_email])
    meta_json = json.dumps({"source": "cli_toggle_admin_role", "reason": args.reason})
    d1_query(
        cf_token,
        sql_insert_audit,
        [audit_id, args.actor_email, user_id, target_email, prev_role, target_role, meta_json, ts],
    )

    append_local_audit(
        audit_path,
        {
            "audit_id": audit_id,
            "mode": "applied",
            "user_id": user_id,
            "target_email": target_email,
            "previous_role": prev_role,
            "new_role": target_role,
            "actor_email": args.actor_email,
            "reason": args.reason,
            "timestamp": ts,
        },
    )
    print(f"Updated {target_email} ({user_id}): {prev_role} -> {target_role} and recorded audit log {audit_id}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
