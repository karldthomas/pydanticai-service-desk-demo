#!/usr/bin/env python3
"""Generate embeddings and upsert the synthetic knowledge corpus into S3 Vectors."""
import argparse
import json
import os
from pathlib import Path
import time

import boto3
from botocore.config import Config

ROOT = Path(__file__).resolve().parents[1]
CORPUS = ROOT / 'app' / 'data' / 'knowledge_articles.json'
EMBEDDING_MODEL_ID = 'amazon.titan-embed-text-v2:0'


def stack_outputs(session: boto3.Session, environment: str) -> dict[str, str]:
    """Read vector bucket/index names from the environment's CloudFormation stack."""
    stack_name = f'service-desk-{environment}-s3-vectors'
    response = session.client('cloudformation').describe_stacks(StackName=stack_name)
    return {item['OutputKey']: item['OutputValue']
        for item in response['Stacks'][0].get('Outputs', [])}


def embed(client, text: str) -> list[float]:
    """Ask Bedrock Titan for the same 1024-dimensional vectors used by the index."""
    response = client.invoke_model(modelId=EMBEDDING_MODEL_ID,
        body=json.dumps({'inputText': text, 'dimensions': 1024, 'normalize': True}))
    return json.loads(response['body'].read())['embedding']


def seed(region: str, profile: str, environment: str,
         bucket_name: str | None = None, index_name: str | None = None) -> int:
    """Embed each article and upsert its vector under a stable title key."""
    session = boto3.Session(profile_name=profile, region_name=region)
    outputs = stack_outputs(session, environment) if not (bucket_name and index_name) else {}
    bucket_name = bucket_name or outputs['VectorBucketName']
    index_name = index_name or outputs['VectorIndexName']
    corpus = json.loads(CORPUS.read_text())
    bedrock = session.client('bedrock-runtime')
    vectors_client = session.client('s3vectors', config=Config(use_dualstack_endpoint=True))
    vectors = []
    for article in corpus:
        source_text = f"{article['title']}\nCategory: {article['category']}\nKeywords: {' '.join(article['keywords'])}\n{article['content']}"
        vectors.append({'key': article['title'], 'data': {'float32': embed(bedrock, source_text)},
            'metadata': {'category': article['category']}})
    for offset in range(0, len(vectors), 500):
        vectors_client.put_vectors(vectorBucketName=bucket_name, indexName=index_name,
            vectors=vectors[offset:offset + 500])
    # Confirm the index can return a just-upserted vector before the runtime smoke test starts.
    for attempt in range(6):
        result = vectors_client.query_vectors(vectorBucketName=bucket_name, indexName=index_name,
            queryVector=vectors[0]['data'], topK=1)
        if any(item.get('key') == vectors[0]['key'] for item in result.get('vectors', [])):
            break
        if attempt == 5:
            raise RuntimeError('S3 Vectors did not return the seeded article during verification')
        time.sleep(2)
    print(f'Upserted {len(vectors)} synthetic knowledge articles into {bucket_name}/{index_name}')
    return len(vectors)


def main():
    """Parse AWS target options so the index can be refreshed outside deployment."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile', default=os.getenv('AWS_PROFILE'))
    parser.add_argument('--region', default=os.getenv('AWS_REGION', 'us-east-1'))
    parser.add_argument('--environment', default='dev')
    parser.add_argument('--vector-bucket')
    parser.add_argument('--index')
    args = parser.parse_args()
    seed(args.region, args.profile, args.environment, args.vector_bucket, args.index)


if __name__ == '__main__':
    main()
