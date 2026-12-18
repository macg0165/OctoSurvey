import json
import unittest
from unittest.mock import Mock, patch

import azure.functions as func
from azure.core.exceptions import ResourceExistsError
from azure.cosmos.exceptions import CosmosResourceExistsError

import function_app
import submission_archive


PAYLOAD = {"surveyId": "test-survey", "submissionId": "test-id", "answers": {"q1": "Oui"}}
DOCUMENT = dict(PAYLOAD, id=PAYLOAD["submissionId"])


class WorkerTests(unittest.TestCase):
    def setUp(self):
        self.message = func.QueueMessage(body=json.dumps(PAYLOAD).encode())
        self.db = Mock()
        self.container = Mock()
        self.blob = self.container.get_blob_client.return_value
        for p in (
            patch.object(function_app, "get_container", return_value=self.db),
            patch.object(submission_archive, "_archive_container", return_value=self.container),
        ):
            p.start()
            self.addCleanup(p.stop)
        self.process = function_app.ProcessSurveySubmission.build().get_user_function()

    def test_new_submission_archives_saved_document(self):
        self.process(self.message)
        self.db.create_item.assert_called_once_with(body=DOCUMENT)
        args, kwargs = self.blob.upload_blob.call_args
        self.assertEqual(json.loads(args[0]), DOCUMENT)
        self.assertFalse(kwargs["overwrite"])
        self.assertEqual(kwargs["content_settings"].content_type, "application/json")
        self.assertRegex(self.container.get_blob_client.call_args.args[0],
                         r"^submissions/[a-f0-9]{64}\.json$")

    def test_blob_failure_propagates_and_retry_repairs_backup(self):
        self.blob.upload_blob.side_effect = [OSError("temporarily unavailable"), None]
        with self.assertRaises(OSError):
            self.process(self.message)
        self.db.create_item.side_effect = CosmosResourceExistsError(status_code=409)
        self.db.read_item.return_value = DOCUMENT
        self.process(self.message)
        self.db.read_item.assert_called_once_with(item="test-id", partition_key="test-survey")
        self.assertEqual(self.blob.upload_blob.call_count, 2)
        self.assertEqual(self.container.get_blob_client.call_args_list[0],
                         self.container.get_blob_client.call_args_list[1])

    def test_identical_existing_backup_is_accepted(self):
        self.process(self.message)
        payload = self.blob.upload_blob.call_args.args[0]
        self.blob.upload_blob.side_effect = ResourceExistsError("already exists")
        self.blob.download_blob.return_value.readall.return_value = payload
        self.db.create_item.side_effect = CosmosResourceExistsError(status_code=409)
        self.db.read_item.return_value = DOCUMENT
        self.process(self.message)
        self.blob.download_blob.assert_called_once()

    def test_different_existing_backup_is_rejected(self):
        self.process(self.message)
        self.blob.upload_blob.side_effect = ResourceExistsError("already exists")
        self.blob.download_blob.return_value.readall.return_value = b"{}"
        with self.assertRaisesRegex(ValueError, "Existing backup does not match"):
            self.process(self.message)

    def test_conflicting_cosmos_duplicate_never_reaches_storage(self):
        self.db.create_item.side_effect = CosmosResourceExistsError(status_code=409)
        self.db.read_item.return_value = dict(DOCUMENT, answers={})
        with self.assertRaisesRegex(ValueError, "Conflicting submission ID"):
            self.process(self.message)
        self.container.get_blob_client.assert_not_called()


if __name__ == "__main__":
    unittest.main()
