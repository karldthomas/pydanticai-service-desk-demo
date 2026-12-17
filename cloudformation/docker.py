"""Use a task-scoped Docker CLI config without editing the operator's saved config."""
from __future__ import annotations
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path


def docker_environment() -> dict[str, str]:
    root = Path(tempfile.gettempdir()) / 'service-desk-docker-config'
    config = root / 'config.json'
    if not config.exists():
        context = subprocess.run(['docker','context','show'],capture_output=True,text=True,check=True).stdout.strip()
        storage = json.loads(subprocess.run(['docker','context','inspect',context,
            '--format','{{json .Storage}}'],capture_output=True,text=True,check=True).stdout)
        destination = root / 'contexts' / 'meta' / Path(storage['MetadataPath']).name
        destination.parent.mkdir(parents=True,exist_ok=True)
        if Path(storage['MetadataPath']).is_dir():
            shutil.copytree(storage['MetadataPath'], destination, dirs_exist_ok=True)
        tls_path = Path(storage['TLSPath'])
        if tls_path.is_dir():
            tls_destination = root / 'contexts' / 'tls' / tls_path.name
            tls_destination.parent.mkdir(parents=True,exist_ok=True)
            shutil.copytree(tls_path,tls_destination,dirs_exist_ok=True)
        root.mkdir(parents=True,exist_ok=True)
        config.write_text(json.dumps({'currentContext':context})+'\n')
    env = os.environ.copy()
    env['DOCKER_CONFIG'] = str(root)
    env['BUILDX_CONFIG'] = str(Path(tempfile.gettempdir()) / 'service-desk-buildx-config')
    # Docker's SDK may resolve helpers from HOME even when DOCKER_CONFIG is
    # set. Use a clean home for Docker while linking the AWS profile directory
    # so AWS CLI calls made by lifecycle hooks keep the selected credentials.
    home = Path(tempfile.gettempdir()) / 'service-desk-docker-home'
    home.mkdir(parents=True, exist_ok=True)
    docker_dir = home / '.docker'
    if not docker_dir.exists():
        docker_dir.symlink_to(root, target_is_directory=True)
    aws_source = Path.home() / '.aws'
    aws_link = home / '.aws'
    if aws_source.is_dir() and not aws_link.exists():
        aws_link.symlink_to(aws_source, target_is_directory=True)
    env['HOME'] = str(home)
    return env


def sam_docker_build_environment() -> dict[str, str]:
    """Isolate Docker's credential lookup for SAM image-function builds.

    Docker SDK credential resolution may consult ``HOME/.docker/config.json``
    even when ``DOCKER_CONFIG`` is set. A temporary home linked to the
    repository's sanitized Docker context prevents an unavailable desktop
    credential helper from breaking a build of a public base image.
    """
    return docker_environment()
