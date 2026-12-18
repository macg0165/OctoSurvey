import azure.functions as func
import logging
import json

app = func.FunctionApp()


@app.queue_trigger(
    arg_name="azqueue",
    queue_name="survey-submissions",
    connection="AzureWebJobsStorage"
)
def ProcessSurveySubmission(azqueue: func.QueueMessage):
    submission = json.loads(
        azqueue.get_body().decode("utf-8")
    )

    logging.info(
        "Received submission: %s",
        submission["submissionId"]
    )

    logging.info(
        "Survey ID: %s",
        submission["surveyId"]
    )

    logging.info("Test message processed successfully")