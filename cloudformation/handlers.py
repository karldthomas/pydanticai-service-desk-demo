"""Deployment lifecycle actions called by the manifest-driven orchestrator."""

from __future__ import annotations
import base64, json, mimetypes, os, subprocess
import hashlib
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import boto3
from cloudformation.docker import docker_environment

def build_and_push_runtime_image(context: dict, profile: str, region: str, **_):
    """Build the AgentCore container and publish it to the stack's ECR repository."""
    uri = context.get('CF_OUT_RepositoryUri')
    if not uri: raise RuntimeError('RepositoryUri output is missing; deploy agent-artifact first')
    registry = uri.split('/')[0]
    docker_env = docker_environment()
    password = subprocess.run(['aws','ecr','get-login-password','--profile',profile,'--region',region],
        capture_output=True,text=True,check=True).stdout.strip()
    # Avoid the host credential helper (often a GUI/keychain helper that is
    # unavailable in automated runs). Docker accepts a temporary auth entry
    # in its isolated config; remove it immediately after the push.
    docker_config = Path(docker_env['DOCKER_CONFIG']) / 'config.json'
    config = json.loads(docker_config.read_text())
    auths = config.setdefault('auths', {})
    auths[registry] = {'auth': base64.b64encode(f'AWS:{password}'.encode()).decode()}
    docker_config.write_text(json.dumps(config) + '\n')
    docker_config.chmod(0o600)
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sources = [Path(repo_root) / item for item in [
        'Dockerfile', '.dockerignore', 'pyproject.toml', 'uv.lock', 'app', 'migrations', 'scripts', 'alembic.ini']]
    digest = hashlib.sha256()
    digest.update(b'linux/arm64\0')
    for source in sources:
        if source.is_file():
            digest.update(source.relative_to(repo_root).as_posix().encode())
            digest.update(source.read_bytes())
        else:
            for item in sorted(p for p in source.rglob('*') if p.is_file()):
                digest.update(item.relative_to(repo_root).as_posix().encode())
                digest.update(item.read_bytes())
    tag = digest.hexdigest()[:20]
    image = f'{uri}:{tag}'
    repository = uri.split('/', 1)[1]
    existing = subprocess.run(['aws','ecr','describe-images','--repository-name',repository,
        '--image-ids',f'imageTag={tag}','--profile',profile,'--region',region],
        capture_output=True,text=True)
    try:
        if existing.returncode:
            subprocess.run(['docker','build','--platform','linux/arm64','-t',image,
                '-f',os.path.join(repo_root,'Dockerfile'),repo_root],check=True,env=docker_env)
            subprocess.run(['docker','push',image],check=True,env=docker_env)
    finally:
        config = json.loads(docker_config.read_text())
        config.get('auths', {}).pop(registry, None)
        if not config.get('auths'):
            config.pop('auths', None)
        docker_config.write_text(json.dumps(config) + '\n')
    context['CONTAINER_URI'] = image
    return context

def _run_fargate_task(context: dict, profile: str, region: str, label: str):
    """Run one private Fargate task and fail deployment if its container exits badly."""
    cluster = context.get('CF_OUT_MigrationClusterArn')
    task_key = {'migration': 'CF_OUT_MigrationTaskDefinitionArn',
        'integration': 'CF_OUT_IntegrationTaskDefinitionArn',
        'vector-seed': 'CF_OUT_VectorSeedTaskDefinitionArn'}[label]
    task_definition = context.get(task_key)
    subnet_ids = [context.get('CF_OUT_PrivateSubnetA'), context.get('CF_OUT_PrivateSubnetB')]
    security_group = context.get('CF_OUT_RuntimeSecurityGroup')
    if not all([cluster, task_definition, *subnet_ids, security_group]):
        raise RuntimeError('AWS task outputs are incomplete')
    network = 'awsvpcConfiguration={subnets=[' + ','.join(subnet_ids) + '],securityGroups=[' + security_group + '],assignPublicIp=DISABLED}'
    result = subprocess.run(['aws','ecs','run-task','--cluster',cluster,
            '--task-definition',task_definition,'--launch-type','FARGATE',
            '--network-configuration',network,'--profile',profile,'--region',region,'--output','json'],
            capture_output=True,text=True,check=True)
    response = json.loads(result.stdout)
    if response.get('failures') or not response.get('tasks'):
        raise RuntimeError(f"Could not start {label} task: {response.get('failures')}")
    task_arn = response['tasks'][0]['taskArn']
    subprocess.run(['aws','ecs','wait','tasks-stopped','--cluster',cluster,'--tasks',task_arn,
            '--profile',profile,'--region',region],check=True)
    result = subprocess.run(['aws','ecs','describe-tasks','--cluster',cluster,'--tasks',task_arn,
        '--profile',profile,'--region',region,'--output','json'],capture_output=True,text=True,check=True)
    task = json.loads(result.stdout)['tasks'][0]
    container = task['containers'][0]
    if task.get('stopCode') != 'EssentialContainerExited' or container.get('exitCode') != 0:
        raise RuntimeError(f"{label} task failed: {task.get('stoppedReason')} / {container.get('reason')}")

def run_database_migrations(context: dict, profile: str, region: str, **_):
    """Apply pending Alembic schema changes after the runtime stack is ready."""
    _run_fargate_task(context, profile, region, 'migration')
    return context

def run_integration_smoke(context: dict, profile: str, region: str, **_):
    """Invoke the AWS-hosted integration check through a one-off Fargate task."""
    _run_fargate_task(context, profile, region, 'integration')
    return context

def seed_vector_store(context: dict, profile: str, region: str, **_):
    """Embed the synthetic articles and upsert them into the S3 Vectors index."""
    _run_fargate_task(context, profile, region, 'vector-seed')
    return context

def publish_web_app(context: dict, profile: str, region: str, **_):
    """Build the static Next.js export, sync S3 objects, and invalidate CloudFront."""
    required = ['CF_OUT_WebBucketName', 'CF_OUT_WebDistributionId', 'CF_OUT_UserPoolId',
                'CF_OUT_UserPoolClientId', 'CF_OUT_ApiBaseUrl']
    missing = [key for key in required if not context.get(key)]
    if missing:
        raise RuntimeError(f'Web deployment outputs are missing: {", ".join(missing)}')
    repo_root = Path(__file__).resolve().parent.parent
    web_dir = repo_root / 'web'
    build_env = os.environ.copy()
    build_env.update({
        'NEXT_PUBLIC_COGNITO_USER_POOL_ID': context['CF_OUT_UserPoolId'],
        'NEXT_PUBLIC_COGNITO_CLIENT_ID': context['CF_OUT_UserPoolClientId'],
        'NEXT_PUBLIC_SERVICE_DESK_API_URL': context['CF_OUT_ApiBaseUrl'],
        'NEXT_TELEMETRY_DISABLED': '1',
    })
    subprocess.run(['npm', 'run', 'build'], cwd=web_dir, env=build_env, check=True)
    output_dir = web_dir / 'out'
    if not (output_dir / 'index.html').is_file():
        raise RuntimeError(f'Static Next.js export is missing: {output_dir / "index.html"}')
    bucket = context['CF_OUT_WebBucketName']
    s3 = boto3.Session(profile_name=profile, region_name=region).client('s3')
    files = [path for path in output_dir.rglob('*') if path.is_file()]
    expected_keys = {path.relative_to(output_dir).as_posix() for path in files}
    def upload(path: Path):
        key = path.relative_to(output_dir).as_posix()
        content_type = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
        cache_control = 'public,max-age=31536000,immutable' if key.startswith('_next/static/') else 'no-cache'
        s3.put_object(Bucket=bucket, Key=key, Body=path.read_bytes(),
            ContentType=content_type, CacheControl=cache_control)
    with ThreadPoolExecutor(max_workers=8) as executor:
        list(executor.map(upload, files))
    paginator = s3.get_paginator('list_objects_v2')
    stale = [item['Key'] for page in paginator.paginate(Bucket=bucket)
        for item in page.get('Contents', []) if item['Key'] not in expected_keys]
    for start in range(0, len(stale), 1000):
        s3.delete_objects(Bucket=bucket, Delete={'Objects': [{'Key': key} for key in stale[start:start + 1000]]})
    subprocess.run(['aws', 'cloudfront', 'create-invalidation', '--distribution-id',
        context['CF_OUT_WebDistributionId'], '--paths', '/*', '--profile', profile,
        '--region', region], check=True)
    return context

HANDLERS = {'build_and_push_runtime_image': build_and_push_runtime_image,
            'run_database_migrations': run_database_migrations,
            'run_integration_smoke': run_integration_smoke,
            'seed_vector_store': seed_vector_store,
            'publish_web_app': publish_web_app}
