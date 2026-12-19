/*
 * WATCHLIST: players we're interested in or talking to (not clients).
 * Shown on the Watchlist tab and, at the bottom, on the Gameboard. They never count as clients:
 * no profile pages, milestones, nightly email or client alerts.
 *
 * Fields:
 *   id       url-safe slug                              (required)
 *   name     full name                                  (required)
 *   espnId   the number in the ESPN player link         (required: school, stats and games load from it)
 *   status   "Interested", "Talking" or "Signed"
 *   note     optional short note (who's in contact, what we like)
 */
window.WATCHLIST = {
  players: [
    {"id": "semetri-carr", "name": "Semetri Carr", "espnId": "5164560", "status": "Interested", "note": ""},
    {"id": "adrien-stevens", "name": "Adrien Stevens", "espnId": "5196920", "status": "Interested", "note": ""},
    {"id": "jayden-reid", "name": "Jayden Reid", "espnId": "4895746", "status": "Interested", "note": ""},
    {"id": "dorian-hayes", "name": "Dorian Hayes", "espnId": "5221325", "status": "Interested", "note": ""},
    {"id": "sam-simmons-jr", "name": "Sam Simmons Jr.", "espnId": "5458282", "status": "Interested", "note": ""},
    {"id": "ben-akoro", "name": "Ben Akoro", "espnId": "5459248", "status": "Interested", "note": ""},
    {"id": "trent-steinour", "name": "Trent Steinour", "espnId": "5196959", "status": "Interested", "note": ""}
  ]
};
