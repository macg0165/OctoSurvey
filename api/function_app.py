import json
import logging
import os
from datetime import datetime, timezone
from functools import lru_cache, wraps
from uuid import uuid4

import azure.functions as func
from azure.core.exceptions import AzureError
from azure.cosmos import CosmosClient
from azure.cosmos.exceptions import CosmosResourceNotFoundError
from azure.storage.queue import QueueClient, TextBase64EncodePolicy

app = func.FunctionApp()


@lru_cache(maxsize=1)
def get_database():
    client = CosmosClient(
        os.environ["COSMOS_ENDPOINT"],
        credential=os.environ["COSMOS_KEY"]
    )
    return client.get_database_client(os.environ["COSMOS_DATABASE"])


def get_container(setting):
    return get_database().get_container_client(os.environ[setting])


@lru_cache(maxsize=1)
def get_queue():
    return QueueClient.from_connection_string(
        os.environ["AzureWebJobsStorage"],
        queue_name="survey-submissions",
        message_encode_policy=TextBase64EncodePolicy()
    )


def response(data, status=200):
    return func.HttpResponse(
        json.dumps(data), status_code=status, mimetype="application/json"
    )


def handle_errors(handler):
    @wraps(handler)
    def wrapper(req: func.HttpRequest) -> func.HttpResponse:
        try:
            return handler(req)
        except AzureError:
            logging.error("Storage request failed in %s", handler.__name__)
            return response({"error": "Storage service unavailable"}, 503)
        except Exception:
            logging.error("Request failed in %s", handler.__name__)
            return response({"error": "Internal server error"}, 500)

    return wrapper


def get_body(req):
    try:
        data = req.get_json()
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def read_survey(survey_id):
    container = get_container("COSMOS_SURVEYS_CONTAINER")
    try:
        return container.read_item(item=survey_id, partition_key=survey_id)
    except CosmosResourceNotFoundError:
        return None


def valid_text(value):
    return isinstance(value, str) and bool(value.strip())


@app.route(route="surveys", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
@handle_errors
def CreateSurvey(req: func.HttpRequest) -> func.HttpResponse:
    body = get_body(req)
    title = body.get("title")
    questions = body.get("questions")
    if not valid_text(title):
        return response({"error": "Survey title is required"}, 400)
    if not isinstance(questions, list) or not questions:
        return response({"error": "At least one question is required"}, 400)

    question_ids = set()
    survey_questions = []
    for question in questions:
        if not isinstance(question, dict) or not valid_text(question.get("text")):
            return response({"error": "Question text is required"}, 400)
        question_id = question.get("questionId")
        if not valid_text(question_id) or question_id in question_ids:
            return response({"error": "Each question needs a unique questionId"}, 400)
        question_ids.add(question_id)

        options = question.get("options")
        if question.get("type") != "multiple-choice":
            return response({"error": "Expected a multiple-choice question"}, 400)
        if (not isinstance(options, list) or len(options) < 2
                or not all(valid_text(option) for option in options)
                or len(set(options)) != len(options)):
            return response({"error": "Provide at least two distinct options"}, 400)

        survey_questions.append({
            "questionId": question_id,
            "text": question["text"],
            "type": "multiple-choice",
            "options": options
        })

    survey_id = str(uuid4())
    survey = {
        "id": survey_id,
        "surveyId": survey_id,
        "title": title.strip(),
        "questions": survey_questions
    }
    get_container("COSMOS_SURVEYS_CONTAINER").create_item(body=survey)
    frontend = os.getenv("FRONTEND_URL", "").rstrip("/")
    return response({
        "surveyId": survey_id,
        "shareUrl": f"{frontend}/take-survey?surveyId={survey_id}",
        "message": "Survey created successfully"
    }, 201)


@app.route(route="surveys/{surveyId}", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
@handle_errors
def GetSurvey(req: func.HttpRequest) -> func.HttpResponse:
    survey = read_survey(req.route_params["surveyId"])
    if survey is None:
        return response({"error": "Survey not found"}, 404)
    return response({
        "surveyId": survey["surveyId"],
        "title": survey["title"],
        "questions": survey["questions"]
    })


@app.route(route="surveys/{surveyId}/responses", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
@handle_errors
def SubmitResponse(req: func.HttpRequest) -> func.HttpResponse:
    survey_id = req.route_params["surveyId"]
    answers = get_body(req).get("answers")
    if not isinstance(answers, list) or not answers:
        return response({"error": "Answers are required"}, 400)

    survey = read_survey(survey_id)
    if survey is None:
        return response({"error": "Survey not found"}, 404)

    remaining = {q["questionId"]: q["options"] for q in survey["questions"]}
    validated = []
    for entry in answers:
        if not isinstance(entry, dict):
            return response({"error": "Invalid answer format"}, 400)
        question_id = entry.get("questionId")
        answer = entry.get("answer")
        if not valid_text(question_id) or answer not in remaining.pop(question_id, []):
            return response({"error": "Invalid question or answer"}, 400)
        validated.append({"questionId": question_id, "answer": answer})
    if remaining:
        return response({"error": "Answer every question"}, 400)

    submission = {
        "submissionId": str(uuid4()),
        "surveyId": survey_id,
        "submittedAt": datetime.now(timezone.utc).isoformat(),
        "answers": validated
    }
    message = json.dumps(submission)
    if len(message.encode("utf-8")) > 49152:
        return response({"error": "Response exceeds the queue message limit"}, 413)
    get_queue().send_message(message)
    return response({
        "submissionId": submission["submissionId"],
        "message": "Response accepted for processing"
    }, 202)


@app.route(route="surveys/{surveyId}/results", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
@handle_errors
def GetResults(req: func.HttpRequest) -> func.HttpResponse:
    survey_id = req.route_params["surveyId"]
    survey = read_survey(survey_id)
    if survey is None:
        return response({"error": "Survey not found"}, 404)

    counts = {
        q["questionId"]: dict.fromkeys(q["options"], 0)
        for q in survey["questions"]
    }
    container = get_container("COSMOS_CONTAINER")
    submissions = container.query_items(
        query="SELECT c.answers FROM c WHERE c.surveyId = @surveyId AND IS_ARRAY(c.answers)",
        parameters=[{"name": "@surveyId", "value": survey_id}],
        partition_key=survey_id
    )
    total = 0
    for submission in submissions:
        total += 1
        for entry in submission["answers"]:
            counts[entry["questionId"]][entry["answer"]] += 1

    return response({
        "surveyId": survey_id,
        "totalResponses": total,
        "results": [
            {"questionId": key, "answers": values}
            for key, values in counts.items()
        ]
    })
