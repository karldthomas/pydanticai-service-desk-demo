"""AWS Lambda entry point for the public FastAPI application.

FastAPI expects ASGI calls, while API Gateway invokes Lambda with an event and
expects a Lambda response. Mangum is the adapter that translates between them.
"""

from mangum import Mangum
from lambda_api.app import app

# Mangum translates Lambda/API Gateway events into the ASGI calls FastAPI expects.
handler = Mangum(app, lifespan="off")
