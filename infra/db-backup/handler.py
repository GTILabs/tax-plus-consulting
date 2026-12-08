"""Daily database backup: pg_dump the Neon database to S3, then email the result via SNS.

Invoked once per database with {"target": "prod"} or {"target": "dev"}; each target has its own
Secrets Manager secret <SECRET_PREFIX><target> (the unpooled DATABASE_URL) and its own bucket
(BUCKET_PROD / BUCKET_DEV), under the db-backup/ prefix. Env: BUCKET_PROD, BUCKET_DEV, TOPIC_ARN, SECRET_PREFIX.
A failure is reported by email and not re-raised, so it is not retried and mailed twice;
crashes and timeouts that skip this code are caught by the CloudWatch alarm instead.
"""

import datetime
import os
import re
import subprocess
import time
from zoneinfo import ZoneInfo

import boto3

s3 = boto3.client("s3")
sns = boto3.client("sns")
secrets = boto3.client("secretsmanager")

BUCKETS = {"prod": os.environ["BUCKET_PROD"], "dev": os.environ["BUCKET_DEV"]}
TOPIC_ARN = os.environ["TOPIC_ARN"]
SECRET_PREFIX = os.environ["SECRET_PREFIX"]
TARGETS = {"prod": "Production", "dev": "Development"}
DUMP = "/tmp/backup.dump"


def redact(text: str) -> str:
    """Never let the connection string's password reach logs or email."""
    return re.sub(r"(postgres(?:ql)?://)[^@\s]+@", r"\1***@", text)[-3000:]


def notify(subject: str, body: str) -> None:
    sns.publish(TopicArn=TOPIC_ARN, Subject=subject[:100], Message=body)


def dump(url: str) -> None:
    cmd = ["pg_dump", "--format=custom", "--compress=9", "--no-owner", "--no-privileges", "--file", DUMP, "--dbname", url]
    for attempt in (1, 2):
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
        if result.returncode == 0:
            return
        if attempt == 1:
            time.sleep(30)  # Neon may be waking from scale-to-zero; try once more.
    raise RuntimeError(f"pg_dump gagal (exit {result.returncode}):\n{redact(result.stderr)}")


def handler(event, context):
    started = time.time()
    target = (event or {}).get("target", "prod")
    label = TARGETS.get(target, target)
    secret_id = f"{SECRET_PREFIX}{target}"
    now = datetime.datetime.now(ZoneInfo("Asia/Jakarta"))
    bucket = BUCKETS.get(target, "")
    key = f"db-backup/{now:%Y/%m}/taxplus-{target}-{now:%Y-%m-%d_%H%M}.dump"
    stamp = f"{now:%d-%m-%Y %H:%M} WIB"
    try:
        if target not in TARGETS:
            raise RuntimeError(f"Target tidak dikenal: {target}")
        url = secrets.get_secret_value(SecretId=secret_id)["SecretString"].strip()
        if not url.startswith("postgres"):
            raise RuntimeError(f"Secret {secret_id} belum berisi DATABASE_URL yang valid.")
        dump(url)
        listing = subprocess.run(["pg_restore", "--list", DUMP], capture_output=True, text=True, timeout=120)
        if listing.returncode != 0:
            raise RuntimeError(f"File backup tidak bisa dibaca pg_restore:\n{redact(listing.stderr)}")
        tables = sum(1 for line in listing.stdout.splitlines() if " TABLE DATA " in line)
        size = os.path.getsize(DUMP)
        s3.upload_file(DUMP, bucket, key, ExtraArgs={"ServerSideEncryption": "AES256"})
        seconds = time.time() - started
        notify(
            f"✅ Backup DB TaxPlus {label} sukses — {now:%d-%m-%Y}",
            f"Backup database TaxPlus {label} berhasil.\n\n"
            f"Waktu   : {stamp}\n"
            f"File    : s3://{bucket}/{key}\n"
            f"Ukuran  : {size / 1024 / 1024:.2f} MB\n"
            f"Tabel   : {tables} tabel berisi data\n"
            f"Durasi  : {seconds:.0f} detik\n\n"
            f"Backup disimpan 7 hari lalu dihapus otomatis.",
        )
        return {"ok": True, "key": key, "bytes": size}
    except Exception as error:  # noqa: BLE001 - every failure must reach the inbox
        message = redact(str(error))
        print(f"backup failed: {message}")
        notify(
            f"❌ Backup DB TaxPlus {label} GAGAL — {now:%d-%m-%Y}",
            f"Backup database TaxPlus {label} gagal.\n\nWaktu : {stamp}\nError :\n{message}\n\n"
            f"Log: CloudWatch Logs → /aws/lambda/{context.function_name}",
        )
        return {"ok": False, "error": message}
    finally:
        if os.path.exists(DUMP):
            os.remove(DUMP)
