# Repository Legend
Overview of the directory structure and purpose of each folder in this repository.

## Directory Structure

```text
.
├── api/                  # Azure Function code
├── docs/                 # Project documentation and diagrams
├── frontend/             # React + Vite web application
│── .env.example          # Template for root-level environment variables
├── .gitignore            # Files and folders excluded from Git tracking
└── README.md             # Repository guide
```

## Directory Descriptions

### `api/`
Contains the Azure Function Apps REST API service responsible for persisting surveys, handling survey submissions, and serving aggregated results to the frontend.

### `docs/`
Stores project documentation such as architecture diagrams, API specifications, database schemas, and setup/deployment notes.

### `frontend/`
The React + Vite single-page application (SPA) for creating surveys, taking surveys, and viewing results.

