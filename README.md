# 🚀 BigQuery Release Radar & X (Twitter) Composer

An interactive, modern web application built with **Python Flask** and **Vanilla Web Technologies (HTML, CSS, JS)** that fetches live Google BigQuery Release Notes from the official RSS feed, categorizes updates, and enables one-click social sharing on **X (Twitter)**.

[![Python](https://img.shields.io/badge/Python-3.8+-3776AB?style=flat&logo=python&logoColor=white)](https://python.org)
[![Flask](https://img.shields.io/badge/Flask-3.1-000000?style=flat&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## 🌟 Key Features

- **📡 Live RSS Feed Aggregation**: Automatically synchronizes with official [Google Cloud BigQuery Release Notes](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml).
- **🏷️ Intelligent Extraction & Tagging**: Parses compound RSS entries into distinct updates tagged by type: `Feature`, `Change`, `Issue`, `Deprecated`, or `Announcement`.
- **🐦 Smart Tweet / X Composer**:
  - Select any release note update to launch an interactive Tweet composer.
  - Choose between 4 preset styles: *Standard*, *⚡ Punchy*, *🛠️ Technical*, or *📢 Announcement*.
  - Live character limit progress bar adhering to Twitter's **280-character rule**.
  - One-click launch via official **Twitter Web Intent**.
- **🔍 Instant Search & Category Filtering**: Real-time keyword search across update titles, dates, categories, and descriptions.
- **🔖 Bookmark Management**: Save release notes to browser `localStorage` for quick reference.
- **🔄 On-Demand Sync with Spinner**: Refresh feed on demand with animated loading feedback and server-side 5-minute caching.
- **✨ Glassmorphism UI**: Dark mode design system with CSS custom properties, responsive grid layout, and toast notifications.

---

## 📁 Project Structure

```
chekwube-event-talks-app/
├── app.py                 # Flask server with feed parser & Tweet generator APIs
├── requirements.txt       # Python dependencies (Flask, requests, feedparser, bs4)
├── README.md              # Project documentation
├── .gitignore             # Git ignore patterns
├── templates/
│   └── index.html         # HTML single-page dashboard layout
└── static/
    ├── css/
    │   └── style.css      # Custom dark mode glassmorphism styles
    └── js/
        └── app.js         # Client state management, search/filters, Tweet modal logic
```

---

## 🛠️ Tech Stack

- **Backend**: Python 3.11+, Flask 3.1, `feedparser`, `beautifulsoup4`, `requests`
- **Frontend**: HTML5, Vanilla JavaScript (ES6+), Vanilla CSS3 (Custom Design System, Glassmorphism)
- **Icons & Fonts**: Font Awesome 6.5, Google Fonts (*Inter*, *JetBrains Mono*)

---

## 🚀 Getting Started

### Prerequisites

- [Python 3.8+](https://www.python.org/downloads/) installed on your machine.
- `pip` package manager.

### 1. Clone the Repository

```bash
git clone https://github.com/chekwubeutomi/chekwube-event-talks-app.git
cd chekwube-event-talks-app
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Run the Flask Development Server

```bash
python app.py
```

### 4. Open in Browser

Navigate to **`http://127.0.0.1:5000`** in your web browser.

---

## 🔌 API Reference

### `GET /api/notes`
Fetches and parses the latest BigQuery release notes.

- **Query Parameters**:
  - `refresh=true` (optional): Forces bypassing the 5-minute server cache to re-fetch directly from Google Cloud RSS.
- **Sample Response**:
  ```json
  {
    "status": "success",
    "cached": false,
    "fetched_at": 1721832000,
    "data": {
      "total_updates": 58,
      "categories": { "Feature": 43, "Change": 8, "Issue": 3 },
      "updates": [
        {
          "id": "entry-0-item-0",
          "date": "July 23, 2026",
          "category": "Change",
          "text": "An updated version of the Simba ODBC driver for BigQuery is now available.",
          "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#July_23_2026"
        }
      ]
    }
  }
  ```

---

### `POST /api/generate-tweet`
Generates a formatted Tweet string optimized for Twitter/X character limits.

- **Request Body**:
  ```json
  {
    "text": "Conversational analytics now supports BigQuery ML models",
    "date": "July 24, 2026",
    "category": "Feature",
    "link": "https://docs.cloud.google.com/bigquery/docs/release-notes",
    "style": "punchy"
  }
  ```
- **Sample Response**:
  ```json
  {
    "status": "success",
    "tweet": "✨ BigQuery Feature (July 24, 2026):\n\nConversational analytics now supports BigQuery ML models...\n\n🔗 https://docs.cloud.google.com/bigquery/docs/release-notes\n#BigQuery #GoogleCloud #DataEngineering",
    "character_count": 218,
    "is_within_limit": true
  }
  ```

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/chekwubeutomi/chekwube-event-talks-app/issues).

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
