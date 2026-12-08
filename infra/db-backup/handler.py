"""Daily database backup: pg_dump the Neon database to S3, then email the result.

Invoked once per database with {"target": "prod"} or {"target": "dev"}; each target has its own
Secrets Manager secret <SECRET_PREFIX><target> (the unpooled DATABASE_URL) and its own bucket
(BUCKET_PROD / BUCKET_DEV), under the db-backup/ prefix.

Email goes out as HTML through Resend (key in <SECRET_PREFIX>resend); if that fails, the plain
text goes through SNS so the result is never lost. A failure is reported by email and not
re-raised, so it is not retried and mailed twice; crashes and timeouts that skip this code are
caught by the CloudWatch alarm (SNS) instead.

Env: BUCKET_PROD, BUCKET_DEV, TOPIC_ARN, SECRET_PREFIX, NOTIFY_EMAILS (comma-separated), EMAIL_FROM, RETENTION_DAYS.
"""

import datetime
import json
import os
import re
import subprocess
import time
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

import boto3

from email_template import render

s3 = boto3.client("s3")
sns = boto3.client("sns")
secrets = boto3.client("secretsmanager")

BUCKETS = {"prod": os.environ["BUCKET_PROD"], "dev": os.environ["BUCKET_DEV"]}
TOPIC_ARN = os.environ["TOPIC_ARN"]
SECRET_PREFIX = os.environ["SECRET_PREFIX"]
RECIPIENTS = [a.strip() for a in os.environ["NOTIFY_EMAILS"].split(",") if a.strip()]
EMAIL_FROM = os.environ.get("EMAIL_FROM", "TaxPlus Backup <noreply@taxplus-consulting.co.id>")
RETENTION_DAYS = int(os.environ.get("RETENTION_DAYS", "7"))
REGION = os.environ.get("AWS_REGION", "ap-southeast-2")
TARGETS = {"prod": "Production", "dev": "Development"}
DUMP = "/tmp/backup.dump"
WIB = ZoneInfo("Asia/Jakarta")
MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]


def redact(text: str) -> str:
    """Never let the connection string's password reach logs or email."""
    return re.sub(r"(postgres(?:ql)?://)[^@\s]+@", r"\1***@", text)[-3000:]


def tanggal(moment: datetime.datetime, with_time: bool = True) -> str:
    text = f"{moment.day} {MONTHS[moment.month - 1]} {moment.year}"
    return f"{text}, {moment:%H.%M} WIB" if with_time else text


def send(subject: str, html: str, text: str) -> None:
    """HTML through Resend; plain text through SNS if Resend is unavailable."""
    try:
        key = secrets.get_secret_value(SecretId=f"{SECRET_PREFIX}resend")["SecretString"].strip()
        request = urllib.request.Request(
            "https://api.resend.com/emails",
            data=json.dumps({"from": EMAIL_FROM, "to": RECIPIENTS, "subject": subject, "html": html, "text": text}).encode(),
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "taxplus-db-backup"},
            method="POST",
        )
        with urllib.request.urlopen(request, timeout=20) as response:
            if response.status < 300:
                return
            raise RuntimeError(f"Resend {response.status}")
    except Exception as error:  # noqa: BLE001 - fall back rather than lose the notification
        print(f"resend failed, falling back to SNS: {error}")
        sns.publish(TopicArn=TOPIC_ARN, Subject=subject[:100], Message=text)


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
    now = datetime.datetime.now(WIB)
    bucket = BUCKETS.get(target, "")
    key = f"db-backup/{now:%Y/%m}/taxplus-{target}-{now:%Y-%m-%d_%H%M}.dump"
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
        size_text = f"{size / 1024 / 1024:.2f} MB" if size >= 1024 * 1024 else f"{size / 1024:.0f} KB"
        console = f"https://s3.console.aws.amazon.com/s3/object/{bucket}?region={REGION}&prefix={urllib.parse.quote(key)}"
        html, text = render(
            status="ok",
            environment=label,
            headline=f"Backup database {label} berhasil",
            intro=f"Database TaxPlus {label} sudah dicadangkan dengan aman ke AWS S3 dan file-nya sudah diperiksa bisa dipulihkan.",
            details=[
                ("Lingkungan", label),
                ("Waktu backup", tanggal(now)),
                ("Ukuran file", size_text),
                ("Isi", f"{tables} tabel berisi data"),
                ("Durasi", f"{seconds:.0f} detik"),
                ("Disimpan sampai", tanggal(now + datetime.timedelta(days=RETENTION_DAYS), with_time=False)),
                ("Lokasi", f"s3://{bucket}/{key}"),
            ],
            action=("Lihat file di AWS S3", console),
            footer=f"Backup berjalan otomatis setiap hari pukul 21.00 WIB dan disimpan {RETENTION_DAYS} hari. "
            "Untuk memulihkan, unduh file dari S3 lalu jalankan pg_restore ke branch Neon baru terlebih dahulu.",
        )
        send(f"✅ Backup {label} berhasil · {tanggal(now, with_time=False)}", html, text)
        return {"ok": True, "key": key, "bytes": size}
    except Exception as error:  # noqa: BLE001 - every failure must reach the inbox
        message = redact(str(error))
        print(f"backup failed: {message}")
        logs = f"https://{REGION}.console.aws.amazon.com/cloudwatch/home?region={REGION}#logsV2:log-groups/log-group/$252Faws$252Flambda$252F{context.function_name}"
        html, text = render(
            status="fail",
            environment=label,
            headline=f"Backup database {label} gagal",
            intro=f"Backup malam ini tidak terbuat. Backup terakhir yang berhasil masih tersimpan di S3 (maksimal {RETENTION_DAYS} hari).",
            details=[("Lingkungan", label), ("Waktu percobaan", tanggal(now)), ("Fungsi", context.function_name)],
            error=message,
            steps=[
                "Baca pesan error di atas; masalah koneksi Neon biasanya pulih sendiri pada jadwal berikutnya.",
                "Bila DATABASE_URL berubah, jalankan infra/db-backup/set-secret.sh lalu coba lagi.",
                "Bila gagal dua hari berturut-turut, periksa log CloudWatch lewat tombol di bawah.",
            ],
            action=("Buka log CloudWatch", logs),
            footer="Backup berikutnya tetap dijadwalkan pukul 21.00 WIB. Email ini dikirim otomatis oleh sistem backup TaxPlus.",
        )
        send(f"❌ Backup {label} GAGAL · {tanggal(now, with_time=False)}", html, text)
        return {"ok": False, "error": message}
    finally:
        if os.path.exists(DUMP):
            os.remove(DUMP)
