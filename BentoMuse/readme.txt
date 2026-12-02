open Staging:
CMD
change directory to D:
cd D:\Documents\Projects\GameApps\InspoGen
python -m http.server 8000
open url http://localhost:8000/index.html



js/
├── app.js                  # Entry point, boot lifecycle, form/filter/shuffle/export wiring
├── state/
│   └── store.js            # Shared state object, localStorage read/write, DOM refs (els)
├── utils/
│   ├── dom.js              # escapeHTML, escapeAttr, loading stage cycler
│   └── color.js            # RGB parsing, WCAG contrast, accent CSS tokens, dominant color extraction & swatch syncing
├── layout/
│   └── bentoGrid.js        # Slot templates, fractional split builders (tall-split, wide-split), shape dispersal & slot capture
├── render/
│   ├── cardRenderer.js     # createCardElement, action buttons (reroll/save/pin), hydratePhotoSwatches
│   └── boardRenderer.js    # renderBoard orchestrating fractional splits + DOM fragment mounting
├── ui/
│   ├── boardEvents.js      # Click delegation on #moodboard (rerollSingleCard, pin, save, swatch copy)
│   ├── savedDrawer.js      # Saved items drawer, category tabs, preview rendering, syncBoardSaveButtonState
│   └── modals.js           # Help modal & dark/light theme toggle   
├── api/
│   ├── client.js        # Shared fetch wrapper, timeout, & query helper
│   ├── photos.js        # Wikimedia Commons (zero-key, CORS-safe)
│   ├── gifs.js          # GIPHY API (client-side key)
│   ├── quotes.js        # Wikiquote API (zero-key, parses sourced quotes)
│   ├── articles.js      # Wikipedia REST & Action API (zero-key)
│   ├── videos.js        # YouTube Data API v3 (HTTP referrer restricted)
│   └── index.js         # Unified aggregator & card normalizer
└── data/
    └── moods.js         # Feeling -> modifier expansion dictionary
