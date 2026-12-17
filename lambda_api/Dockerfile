FROM public.ecr.aws/lambda/python:3.12
WORKDIR ${LAMBDA_TASK_ROOT}
COPY --from=ghcr.io/astral-sh/uv:0.13.16 /uv /uvx /usr/local/bin/
COPY pyproject.toml uv.lock ./
RUN uv export --locked --no-dev --no-emit-project --format requirements-txt -o /tmp/requirements.txt \
    && uv pip install --system --target ${LAMBDA_TASK_ROOT} -r /tmp/requirements.txt \
    && uv pip install --system --target ${LAMBDA_TASK_ROOT} mangum==0.22.0
RUN mkdir -p /etc/ssl/certs && python -c "import urllib.request; urllib.request.urlretrieve('https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem','/etc/ssl/certs/rds-global-bundle.pem')"
COPY app ./app
COPY lambda_api ./lambda_api
CMD ["lambda_api.handler.handler"]
