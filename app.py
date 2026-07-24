import os
import re
import time
import requests
import feedparser
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
ALT_FEED_URL = "https://cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache to make reloads fast while allowing force-refresh
cache = {
    "data": None,
    "last_fetched": 0
}

def clean_html_formatting(soup_element):
    """Clean HTML formatting while keeping target links absolute."""
    for a in soup_element.find_all('a', href=True):
        if a['href'].startswith('/'):
            a['href'] = 'https://docs.cloud.google.com' + a['href']
        a['target'] = '_blank'
        a['rel'] = 'noopener noreferrer'
    return str(soup_element)

def extract_plain_text(element):
    """Extract clean text with appropriate spacing around elements."""
    text = element.get_text(separator=' ', strip=True)
    text = re.sub(r'\s+', ' ', text)
    return text

def parse_release_feed(xml_content):
    feed = feedparser.parse(xml_content)
    updates = []
    category_counts = {}

    for entry_idx, entry in enumerate(feed.entries):
        date_str = entry.get('title', 'Unknown Date')
        link = entry.get('link', 'https://cloud.google.com/bigquery/docs/release-notes')
        entry_id = entry.get('id', f'entry-{entry_idx}')
        updated_date = entry.get('updated', '')

        summary_html = entry.get('summary', '') or (entry.get('content', [{}])[0].get('value', ''))
        soup = BeautifulSoup(summary_html, 'html.parser')
        
        h3_tags = soup.find_all('h3')

        if h3_tags:
            for item_idx, h3 in enumerate(h3_tags):
                category = h3.get_text(strip=True) or 'General'
                
                # Gather content elements following this h3 until the next h3
                content_nodes = []
                curr = h3.next_sibling
                while curr and curr.name != 'h3':
                    if curr.name:
                        content_nodes.append(curr)
                    curr = curr.next_sibling

                # Build HTML string and plain text for this sub-update
                html_parts = []
                text_parts = []
                
                for node in content_nodes:
                    html_parts.append(clean_html_formatting(node))
                    text_parts.append(extract_plain_text(node))

                combined_html = "".join(html_parts)
                combined_text = " ".join(text_parts).strip()

                if not combined_text and not combined_html:
                    continue

                item_id = f"{entry_id}-item-{item_idx}"
                category_counts[category] = category_counts.get(category, 0) + 1

                updates.append({
                    "id": item_id,
                    "date": date_str,
                    "updated_raw": updated_date,
                    "category": category,
                    "html": combined_html,
                    "text": combined_text,
                    "link": link,
                    "entry_title": date_str
                })
        else:
            # Entry without h3 tag
            category = "General"
            category_counts[category] = category_counts.get(category, 0) + 1
            combined_html = clean_html_formatting(soup)
            combined_text = extract_plain_text(soup)

            updates.append({
                "id": f"{entry_id}-item-0",
                "date": date_str,
                "updated_raw": updated_date,
                "category": category,
                "html": combined_html,
                "text": combined_text,
                "link": link,
                "entry_title": date_str
            })

    return {
        "feed_title": feed.feed.get("title", "BigQuery Release Notes"),
        "feed_description": feed.feed.get("description", "Latest release notes and updates for Google BigQuery"),
        "total_updates": len(updates),
        "total_entries": len(feed.entries),
        "categories": category_counts,
        "updates": updates
    }

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/notes", methods=["GET"])
def get_notes():
    force_refresh = request.args.get("refresh", "false").lower() == "true"
    current_time = time.time()

    # Return cached data if fresh (less than 5 minutes old) and refresh not explicitly requested
    if not force_refresh and cache["data"] is not None and (current_time - cache["last_fetched"] < 300):
        return jsonify({
            "status": "success",
            "cached": True,
            "fetched_at": cache["last_fetched"],
            "data": cache["data"]
        })

    try:
        resp = requests.get(FEED_URL, timeout=10)
        if resp.status_code != 200:
            resp = requests.get(ALT_FEED_URL, timeout=10)

        if resp.status_code != 200:
            return jsonify({"status": "error", "message": f"Failed to fetch feed. Status code: {resp.status_code}"}), 502

        parsed_data = parse_release_feed(resp.content)
        cache["data"] = parsed_data
        cache["last_fetched"] = current_time

        return jsonify({
            "status": "success",
            "cached": False,
            "fetched_at": current_time,
            "data": parsed_data
        })
    except Exception as e:
        # Fallback to cache if available
        if cache["data"] is not None:
            return jsonify({
                "status": "success",
                "cached": True,
                "warning": f"Fetch error: {str(e)}. Displaying cached data.",
                "fetched_at": cache["last_fetched"],
                "data": cache["data"]
            })
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route("/api/generate-tweet", methods=["POST"])
def generate_tweet():
    data = request.json or {}
    text = data.get("text", "")
    date = data.get("date", "")
    category = data.get("category", "Update")
    link = data.get("link", "")
    style = data.get("style", "standard")

    category_emoji = {
        "Feature": "✨",
        "Change": "🔄",
        "Issue": "⚠️",
        "Deprecated": "🛑",
        "General": "📢"
    }.get(category, "🚀")

    # Trim main text to fit within Twitter 280 character limit
    # URL takes ~23 chars on Twitter
    
    if style == "punchy":
        header = f"{category_emoji} BigQuery {category} ({date}):"
        hashtags = "#BigQuery #GoogleCloud #DataEngineering"
    elif style == "technical":
        header = f"🛠️ Google BigQuery Update | {date}"
        hashtags = "#BigQuery #SQL #CloudData"
    elif style == "announcement":
        header = f"📢 JUST IN: BigQuery {category}!"
        hashtags = "#BigQuery #GCP #Data"
    else:  # standard
        header = f"{category_emoji} BigQuery Release Note ({date}):"
        hashtags = "#BigQuery #GoogleCloud"

    # Calculate max allowed length for body text
    # 280 - (header + link + hashtags + spacing + magic margin)
    reserved = len(header) + len(link) + len(hashtags) + 8
    max_body_len = max(50, 280 - reserved)

    body = text
    if len(body) > max_body_len:
        body = body[:max_body_len - 3].rstrip() + "..."

    tweet_content = f"{header}\n\n{body}\n\n🔗 {link}\n{hashtags}"

    return jsonify({
        "status": "success",
        "tweet": tweet_content,
        "character_count": len(tweet_content),
        "is_within_limit": len(tweet_content) <= 280
    })

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
