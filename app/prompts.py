"""Read the deployed support-agent prompt from Amazon Bedrock Prompt Management."""
from __future__ import annotations

import os
from functools import lru_cache
from typing import Any

import boto3


@lru_cache(maxsize=1)
def _bedrock_agent_client():
    """Reuse an AWS SDK client; the prompt text itself is fetched for each agent run."""
    return boto3.client("bedrock-agent", region_name=os.environ.get("AWS_REGION", "us-east-1"))


def get_support_prompt() -> dict[str, Any]:
    """Read the CloudFormation-managed draft using Bedrock Prompt Management's GetPrompt."""
    prompt_arn = os.environ.get("SUPPORT_PROMPT_ARN")
    if not prompt_arn:
        raise RuntimeError("SUPPORT_PROMPT_ARN is not configured")
    return _bedrock_agent_client().get_prompt(
        promptIdentifier=prompt_arn,
        promptVersion="DRAFT",
        includedData="ALL_DATA",
    )


def get_support_instructions() -> str:
    """Return the system instruction text from the default prompt variant."""

    prompt = get_support_prompt()
    variants = prompt.get("variants") or []
    variant = next(
        (item for item in variants if item.get("name") == prompt.get("defaultVariant")),
        variants[0] if variants else None,
    )
    if not variant:
        raise RuntimeError("Bedrock support prompt has no variants")
    chat = (variant.get("templateConfiguration") or {}).get("chat") or {}
    instructions = "\n\n".join(
        block["text"].strip()
        for block in chat.get("system", [])
        if isinstance(block, dict) and isinstance(block.get("text"), str) and block["text"].strip()
    )
    if not instructions:
        raise RuntimeError("Bedrock support prompt has no system instructions")
    return instructions


def support_prompt_settings() -> dict[str, str]:
    """Return the active prompt template and metadata for the read-only UI."""

    prompt = get_support_prompt()
    variants = prompt.get("variants") or []
    variant = next(
        (item for item in variants if item.get("name") == prompt.get("defaultVariant")),
        variants[0] if variants else None,
    )
    if not variant:
        raise RuntimeError("Bedrock support prompt has no variants")
    configuration = variant.get("templateConfiguration") or {}
    chat = configuration.get("chat") or {}
    if variant.get("templateType") == "TEXT":
        text = (configuration.get("text") or {}).get("text", "")
    else:
        blocks = chat.get("system", [])
        text = "\n\n".join(block.get("text", "").strip() for block in blocks if block.get("text"))
        messages = chat.get("messages", [])
        for message in messages:
            role = str(message.get("role", "")).capitalize()
            content = "\n".join(block.get("text", "") for block in message.get("content", []) if block.get("text"))
            if content.strip():
                text = f"{text}\n\n[{role}]\n{content.strip()}" if text else f"[{role}]\n{content.strip()}"
    if not text.strip():
        raise RuntimeError("Bedrock support prompt is empty")
    return {
        "name": str(prompt.get("name", "Support agent")),
        "version": str(prompt.get("version", "DRAFT")),
        "updatedAt": prompt.get("updatedAt").isoformat() if prompt.get("updatedAt") else "",
        "text": text.strip(),
    }
