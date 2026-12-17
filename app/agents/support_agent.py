"""Configure the PydanticAI agent that calls Bedrock and exposes typed tools.

PydanticAI sits between application code and the language model. The ``Agent``
holds the model, available tools, dependencies, and output contract. On each
``run``, PydanticAI sends the prompt plus those contracts to Bedrock, executes
requested Python tools, returns tool results to the model, and parses its final
answer into the declared Pydantic output type.
"""

import os
from pydantic_ai import Agent, RunContext
from pydantic_ai.models.bedrock import BedrockConverseModel
from pydantic_ai.providers.bedrock import BedrockProvider
from app.schemas import SupportResponse
from app.agents.dependencies import AgentDependencies
from app.prompts import get_support_instructions

# The provider selects AWS Bedrock Converse. PydanticAI builds each request,
# including the tool schemas and structured-output instructions, for this model.
model = BedrockConverseModel(os.environ.get('BEDROCK_MODEL_ID', 'us.amazon.nova-2-lite-v1:0'),
    provider=BedrockProvider(region_name=os.environ.get('AWS_REGION', 'us-east-1')))
# ``deps_type`` documents the object tools receive; ``output_type`` is the result
# contract PydanticAI validates. Importing tools registers them on this Agent.
support_agent = Agent(model, deps_type=AgentDependencies, output_type=SupportResponse)


@support_agent.instructions
async def managed_support_instructions(_: RunContext[AgentDependencies]) -> str:
    """Load the system prompt dynamically instead of baking it into the container image."""
    import asyncio

    return await asyncio.to_thread(get_support_instructions)
