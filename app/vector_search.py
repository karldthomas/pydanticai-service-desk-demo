"""Bedrock embeddings and Amazon S3 Vectors article retrieval."""
import json
import os
from functools import lru_cache

import boto3
from botocore.config import Config

EMBEDDING_MODEL_ID = os.getenv('BEDDING_MODEL_ID', 'amazon.titan-embed-text-v2:0')


@lru_cache(maxsize=1)
def _clients():
    """Reuse Bedrock embedding and S3 Vectors clients across warm Lambda/container calls."""
    region = os.getenv('AWS_REGION', 'us-east-1')
    return (boto3.client('bedrock-runtime', region_name=region),
            boto3.client('s3vectors', region_name=region,
                config=Config(use_dualstack_endpoint=True)))


def embed_text(text: str) -> list[float]:
    """Turn text into a numeric embedding so meaning can be compared by vector search."""
    bedrock, _ = _clients()
    response = bedrock.invoke_model(modelId=EMBEDDING_MODEL_ID,
        body=json.dumps({'inputText': text, 'dimensions': 1024, 'normalize': True}))
    return json.loads(response['body'].read())['embedding']


def query_article_titles(text: str, top_k: int = 5) -> list[dict]:
    """Return nearest article keys; the caller loads full article text from Aurora."""
    bucket_name = os.getenv('VECTOR_BUCKET_NAME')
    index_name = os.getenv('VECTOR_INDEX_NAME')
    if not bucket_name or not index_name:
        raise RuntimeError('VECTOR_BUCKET_NAME and VECTOR_INDEX_NAME must be configured')
    _, vectors = _clients()
    response = vectors.query_vectors(vectorBucketName=bucket_name, indexName=index_name,
        queryVector={'float32': embed_text(text)}, topK=top_k, returnDistance=True)
    return [{'title': item['key'], 'distance': item.get('distance')}
        for item in response.get('vectors', [])]
