# Lambda image with the PostgreSQL 18 client tools, matching Neon's server version (pg_dump must not be
# older than the server). Built on the official postgres image plus the Lambda runtime interface client.
FROM public.ecr.aws/docker/library/postgres:18-bookworm
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-pip ca-certificates tzdata \
 && pip3 install --no-cache-dir --break-system-packages awslambdaric boto3 \
 && rm -rf /var/lib/apt/lists/* \
 && pg_dump --version
WORKDIR /var/task
COPY handler.py email_template.py ./
ENTRYPOINT ["python3", "-m", "awslambdaric"]
CMD ["handler.handler"]
