# 4. Data and Analytics

## 4.1 Data types and polyglot persistence
OctoSurvey uses Azure Cosmos DB as the operational database for JSON survey definitions and submissions. Submissions carry a survey ID and a submission ID; the worker maps the submission ID to Cosmos DB's document ID. The live application should query its operational store for results. A separate private Azure Blob Storage container holds JSON backups of processed submissions. Blob Storage is not used to serve live results. This split lets Cosmos DB handle indexed queries while Blob Storage provides object storage for backup and potential offline analysis.

## 4.2 Partitioning and write path
The Cosmos DB submission partition key is `/surveyId`; it keeps submissions for a given survey together and supports queries scoped to that survey. One unusually popular survey can still concentrate traffic on one partition, so monitor throttling for high-traffic events. The queue worker first writes to Cosmos DB, then writes an immutable JSON object to Blob Storage. The object key is a hash of the survey ID and submission ID together, so retries use the same name and IDs are not exposed in blob paths.

If the Cosmos write succeeds but the Blob write fails, the worker propagates the error. When the queue retries the message, the worker verifies the existing Cosmos record and retries the archive. If the blob already exists, it verifies the contents rather than overwriting them. These are separate writes, not a cross-service transaction. Monitor the poison queue for exhausted retries and investigate before replaying messages.

## 4.3 Redundancy, recovery and analytics
Use a private container with anonymous access disabled. As a lab baseline, choose locally redundant storage (LRS) if it meets the group's cost and availability requirements. LRS does not protect against a regional outage; zone- or geo-redundant storage can be considered if the recovery requirements justify it and the subscription allows it. Record the actual deployed region and redundancy setting after verification. The archive includes processed submissions, not survey definitions or all Cosmos metadata, and does not replace a full database backup. Restore should first be rehearsed in a separate environment.

The operational database can support response counts and option distributions per survey. Historical JSON backups could feed offline analysis without querying the live application. No offline analytics job is included in this contribution.

## 4.4 Deployment and verification checklist
- Create or select the group's designated Azure Storage account and create a **private** container (for example, `survey-archive`). Do not create public access or add connection strings to Git.
- In the Worker Function App settings, add `SURVEY_ARCHIVE_CONNECTION_STRING` and `SURVEY_ARCHIVE_CONTAINER`. Only authorized operators should configure the credential. Prefer managed identity for a production version.
- Deploy the Worker once those settings are present. No change is needed to the existing `AzureWebJobsStorage` queue binding.
- Submit one synthetic response. Verify the Cosmos item and matching JSON blob, then replay the same synthetic message and verify that only one blob exists. Capture evidence of the private container, the blob, and the corresponding Worker run without exposing credentials or real user data.
- Add the team's Cosmos DB screenshots and the Blob Storage verification captures to the shared report once collected. This branch documents the implementation; cloud deployment and live evidence are separate.
