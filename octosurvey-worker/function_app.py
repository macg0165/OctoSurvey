import os
from functools import lru_cache
from azure.cosmos import CosmosClient
from azure.cosmos.exceptions import CosmosResourceExistsError
import azure.functions as func
import logging
import json

from submission_archive import archive_submission

app = func.FunctionApp()
@lru_cache(maxsize=1)
def get_container():
    client = CosmosClient(
        os.environ["COSMOS_ENDPOINT"],
        credential=os.environ["COSMOS_KEY"]
    )

    database = client.get_database_client(
        os.environ["COSMOS_DATABASE"]
    )

    return database.get_container_client(
        os.environ["COSMOS_CONTAINER"]
    )


@app.queue_trigger(
    arg_name="azqueue",
    queue_name="survey-submissions",
    connection="AzureWebJobsStorage"
)
def ProcessSurveySubmission(azqueue: func.QueueMessage):
    submission = json.loads(
        azqueue.get_body().decode("utf-8")
    )

    document = dict(submission)
    document["id"] = submission["submissionId"]

    container = get_container()

    try:
        container.create_item(body=document)

        logging.info(
            "Submission saved to Cosmos DB: %s",
            document["id"]
        )

    except CosmosResourceExistsError:
        existing = container.read_item(
            item=document["id"],
            partition_key=document["surveyId"]
        )

        if any(existing.get(k) != v for k, v in document.items()):
            raise ValueError("Conflicting submission ID")

        logging.info(
            "Submission already in Cosmos DB: %s",
            document["id"]
        )

    # Run this on both new inserts and retries. If archiving fails after the
    # Cosmos write, the queue can retry and repair the missing copy.
    archive_submission(document)
    logging.info("Submission archive verified in Blob Storage")
