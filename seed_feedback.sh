#!/bin/bash

API_URL="https://feedback-analysis.kashmirachetan75.workers.dev/api/feedback"

SOURCES=("Discord" "Twitter" "App Forum" "Jira Ticket" "Customer Review" "Reddit" "Email Support")

MESSAGES=(
  "The dashboard is confusing and slow"
  "Love the new UI but performance could be better"
  "Search works well but filters are hard to understand"
  "Notifications are useful but sometimes overwhelming"
  "The onboarding flow needs clearer instructions"
  "App crashes occasionally on startup"
  "Dark mode looks great, please add more themes"
  "Too many clicks to complete a simple task"
  "Customer support was responsive and helpful"
  "Export feature is missing important fields"
  "Latency spikes when loading large datasets"
  "Would love better documentation examples"
  "Permissions system is confusing"
  "Mobile experience feels incomplete"
  "Great product overall, just needs polish"
)

for i in {1..100}
do
  SOURCE=${SOURCES[$RANDOM % ${#SOURCES[@]}]}
  MESSAGE=${MESSAGES[$RANDOM % ${#MESSAGES[@]}]}

  curl -s -X POST "$API_URL" \
    -H "Content-Type: application/json" \
    -d "{\"source\":\"$SOURCE\",\"message\":\"$MESSAGE\"}" > /dev/null

  echo "Inserted feedback $i"
  sleep 0.2
done

echo "✅ Done seeding feedback"
