"""Write one immutable JSON backup per successfully stored survey submission."""

import hashlib
import json
import os
from functools import lru_cache

from azure.core.exceptions import ResourceExistsError
from azure.storage.blob import BlobServiceClient, ContentSettings


@lru_cache(maxsize=1)
def _archive_container():
    service = BlobServiceClient.from_connection_string(
        os.environ["SURVEY_ARCHIVE_CONNECTION_STRING"]
    )
    return service.get_container_client(os.environ["SURVEY_ARCHIVE_CONTAINER"])


def _selection_key(survey_id, submission_id):
    # Hash the partition key and ID together so distinct surveys cannot
    # collide on a reused submission ID. IDs are not written to blob names.
    identity = json.dumps(
        [survey_id, submission_id], ensure_ascii=False, separators=(",", ":")
    ).encode("utf-8")
    return hashlib.sha256(identity).hexdigest()


def archive_submission(document):
    key = _selection_key(document["surveyId"], document["id"])
    blob = _archive_container().get_blob_client(f"submissions/{key}.json")
    payload = json.dumps(
        document, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")

    try:
        blob.upload_blob(
            payload,
            overwrite=False,
            content_settings=ContentSettings(content_type="application/json"),
        )
    except ResourceExistsError:
        if blob.download_blob().readall() != payload:
            raise ValueError("Existing backup does not match the Cosmos submission")
