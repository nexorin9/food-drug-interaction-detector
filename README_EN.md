# Food-Drug Interaction Detection System

## Project Overview

**food-drug-interaction-detector** is a practical tool for hospital nutrition departments, medical insurance offices, and clinical departments, designed to detect dietary contraindications during patient medication.

When the nutrition department creates meal plans for patients on specific medications, the system automatically compares menu ingredients against the patient's medication contraindication knowledge base, alerts for potentially interacting food-drug combinations (such as warfarin-vitamin K, MAO inhibitor-tyramine, etc.), and generates intuitive HTML alert sheets or CSV/JSON reports.

## Core Features

- **Contraindication Knowledge Base**: Contains Western medicine-food and Traditional Chinese medicine-food contraindication rules, extensible
- **Menu Parsing**: Supports CSV/Excel/JSON/plain text import, automatically parses dish ingredients
- **Rule Matching Engine**: Quickly compares patient medications with menu ingredients, outputs risk levels (high/medium/low)
- **Multi-format Output**: HTML alert sheets, CSV lists, JSON structured data
- **CLI Tool**: Detection completed with a single command
- **REST API**: Supports hospital information system integration
- **Batch Detection**: Supports batch patient-menu pair detection, generates summary dashboards

## Tech Stack

- **Node.js / TypeScript** (pure rule engine, no LLM)
- Core dependencies: `commander` (CLI), `xlsx` (Excel), `csv-parse` (CSV), `ejs` (templates), `express` (API)

## Quick Start

### Install

```bash
npm install
```

### Build

```bash
npm run build
```

### Single Detection

```bash
node dist/bin/cli.js --menu data/sample-menu.csv --patient 华法林 --format html --output output/
```

### Interactive Mode

```bash
node dist/bin/cli.js
```

### Start REST API

```bash
node dist/bin/cli.js --serve --port 3000
```

### Health Check Endpoint

Used for load balancer and container orchestration probes:

```bash
curl http://localhost:3000/health
# Returns: { "status": "ok", "timestamp": "...", "version": "1.0.0" }
```

### Batch Detection

```bash
node dist/bin/cli.js --batch data/batch-input.csv --output batch-output/
```

## Configuration

The system supports configuration via config file or environment variables.

### Config File

Copy `config.example.json` to `config.json` and modify:

```json
{
  "api": {
    "port": 3000,
    "apiKey": "your-api-key-here"
  },
  "log": {
    "level": "info",
    "directory": "logs"
  },
  "knowledgeBase": {
    "path": "data"
  },
  "data": {
    "path": "data"
  },
  "templates": {
    "path": "templates"
  },
  "env": "dev"
}
```

### Environment Variables

Environment variables override corresponding values in the config file:

| Environment Variable | Description | Default Value |
|---------------------|-------------|---------------|
| `API_PORT` | API server port | 3000 |
| `API_KEY` | API authentication key | empty |
| `LOG_LEVEL` | Log level (debug/info/warn/error) | info |
| `LOG_DIRECTORY` | Log file directory | logs |
| `KNOWLEDGE_BASE_PATH` | Knowledge base directory | data |
| `DATA_PATH` | Data directory | data |
| `TEMPLATES_PATH` | Template directory | templates |
| `NODE_ENV` | Runtime environment (dev/test/prod) | dev |

### Multi-environment Configuration

Production environment must set `API_KEY`:

```bash
export NODE_ENV=prod
export API_KEY=your-secure-api-key
node dist/bin/cli.js --serve
```

## Sample Data

The project provides three sets of sample menus and patient data at different risk levels for quick feature validation:

### Sample Menus

| File | Risk Level | Use Case |
|------|------------|----------|
| `data/sample-menu-high-risk.csv` | High | Warfarin patients, containing spinach, pork liver, green tea, etc. high vitamin K foods |
| `data/sample-menu-medium-risk.csv` | Medium | Regular dishes, common Chinese and Western cuisine |
| `data/sample-menu-low-risk.csv` | Low/No risk | Light dishes with almost no contraindicated ingredients |

### Sample Patients

`data/sample-patients.json` contains 3 simulated patients:

- **Patient A**: Atrial fibrillation, taking warfarin (high-risk vitamin K)
- **Patient B**: Hyperlipidemia, taking atorvastatin (high-risk grapefruit)
- **Patient C**: History of gastric ulcer, taking aspirin (medium-risk alcohol)

### Usage Examples

```bash
# Detect high-risk patient (warfarin vs high vitamin K menu)
node dist/bin/cli.js --menu data/sample-menu-high-risk.csv --patient 华法林 --format html --output output/

# Detect using sample patient data
node dist/bin/cli.js --menu data/sample-menu-medium-risk.csv --patient 阿托伐他汀 --format html --output output/

# Batch mode (requires batch-input.csv, format: patient_id,medications,menu_file_path)
node dist/bin/cli.js --batch data/batch-input.csv --output batch-output/
```

## Directory Structure

```
food-drug-interaction-detector/
├── src/
│   ├── bin/          # CLI entry point
│   ├── engine/      # Rule matching engine
│   ├── loaders/     # Data loaders
│   ├── utils/       # Utility functions
│   └── api/         # REST API
├── data/             # Knowledge base and sample data
├── templates/         # HTML templates
├── package.json
└── README.md
```

## Use Cases

- **Nutrition Department**: Pre-check contraindicated ingredients when creating meal plans for patients on long-term medication in cardiovascular and other departments
- **Medical Insurance Office**: Verify contraindication relationships when auditing patient dietary orders
- **Information Department**: Integrate into HIS/EMR as a clinical decision support plugin

## Compliance Notice

This tool only provides **dietary recommendations** and does not involve diagnosis, treatment, or medication adjustment. All output content is for reference only. Specific clinical decisions should be made by medical institutions and licensed physicians.

## Docker Deployment

### Build Docker Image

```bash
docker build -t food-drug-interaction-detector:latest .
```

### Start with docker-compose

```bash
# Start API service
docker-compose up -d

# View logs
docker-compose logs -f fdi-api

# Stop services
docker-compose down
```

### Environment Variable Configuration

| Environment Variable | Description | Default Value |
|---------------------|-------------|---------------|
| `API_KEY` | API authentication key (required in production) | empty |
| `API_PORT` | API server port | 3000 |
| `LOG_LEVEL` | Log level (debug/info/warn/error) | info |

### Production Environment Example

```bash
# Set API Key
export API_KEY=your-secure-api-key

# Start services
docker-compose up -d
```

### Health Check

Container has built-in health checks, automatically monitoring service status:

```bash
# View container health status
docker inspect --format='{{.State.Health.Status}}' food-drug-interaction-api
```

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
